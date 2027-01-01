'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { EarlierIcon, LaterIcon } from './icons';
import { seaLevelAt, seaLevelLabel } from '@/lib/climate';
import { GHS_POP_FROM } from '@/lib/constants';
import { momentAt, momentsBeside, type Moment } from '@/lib/moments';
import { agoLabel, calendarLabel, worldPeople } from '@/lib/estimate';
import { dataStatus, populationRangeAt } from '@/lib/time';
import { tierAt, yearSource } from '@/lib/provenance';

interface Props {
  time: number;
  loading: [number, number] | null;
  /** The moment told at the right of the line, if any. */
  note: Moment | null;
  /** Replaces the plain calendar label (the time bar makes it editable). */
  calendar?: ReactNode;
  /** Goes to a moment: gives the note its earlier and later arrows. */
  onMoment?: (moment: Moment) => void;
}

/** Sea levels closer to today's than this are not worth a word, metres. */
const SEA_WORTH_SAYING_M = 5;

/** How long the year must stand still before the readout is read out, ms. Longer than the slide to a picked year (TimeBar
 * `GLIDE_MS`, 450) and the usual half second before a held key starts to repeat, so neither is read out on the way. */
export const SETTLED_MS = 1000;

/** The one readout, above the time bar: years ago, calendar year and people; sea level only when it differs from today; a quiet
 * note when the people are modelled or between data years, and a small dot while data loads (the bar's needle also
 * turns dashed). A moment's note takes the empty right of the same line, so the bar never changes height. On a narrow screen the
 * calendar year leads and the years ago and sea level are left out. */
export default function TimeReadout({
  time,
  loading,
  note,
  calendar,
  onMoment,
}: Props) {
  const modelled = tierAt(Math.round(time)) === 'modelled'; // as the calendar label rounds
  const rough = yearSource(Math.round(time)) === 'blend';
  const afterHyde = yearSource(time) === 'blend' || yearSource(time) === 'ghs';
  const status = dataStatus(time);
  const sea = Math.round(seaLevelAt(time));
  const seaWorthSaying = Math.abs(sea) >= SEA_WORTH_SAYING_M;
  const moment = momentAt(time);
  // The same line as heard: the year and what the screen says of it. The moment stood on, not one the mouse passes over.
  const spoken = [
    agoLabel(time),
    calendarLabel(time),
    worldPeople(populationRangeAt(time)),
    seaWorthSaying && seaLevelLabel(time),
    modelled ? 'modelled' : rough ? 'rough' : !status.exact && 'estimated',
    moment && `${moment.label}: ${moment.note}`,
  ]
    .filter(Boolean)
    .join(', ');
  const readout = (
    <div
      className="mb-2 flex items-baseline gap-x-3 whitespace-nowrap"
      data-testid="time-readout"
    >
      <span className="text-[17px] font-semibold leading-tight text-[var(--ov-text)] tabular-nums max-sm:hidden">
        {agoLabel(time)}
      </span>
      {calendar ?? (
        <span className="text-[13px] text-[var(--ov-text-2)] tabular-nums">
          {calendarLabel(time)}
        </span>
      )}
      <span
        className={`text-[13px] text-[var(--ov-amber)] tabular-nums max-sm:ml-auto ${note ? 'max-sm:hidden' : ''}`}
      >
        {worldPeople(populationRangeAt(time))}
      </span>
      {seaWorthSaying && (
        <span
          className="ov-tip text-[12px] text-[var(--ov-data)] tabular-nums max-sm:hidden"
          title="Global sea level relative to today. Spratt & Lisiecki v2 (2025), CC BY."
        >
          {seaLevelLabel(time)}
        </span>
      )}
      {modelled ? (
        <span
          className="ov-tip text-[12px] text-[var(--ov-text-3)]"
          title="Before 10,000 BCE there is no HYDE data. People are a model: plant productivity, climate and when people arrived, scaled to a low-to-high world total from the literature. Drawn every 1,000 years."
        >
          modelled
        </span>
      ) : rough ? (
        <span
          className="ov-tip text-[12px] text-[var(--ov-text-3)]"
          title={`HYDE stops at 1900 and the GHS-POP maps start in 1975. Between them, each place's people are a rough blend of its 1900 and 1975 numbers, scaled to UN World Population Prospects totals: the totals are right, where people live is only rough. From ${GHS_POP_FROM}, GHS-POP (JRC) maps every 10 years.`}
        >
          rough
        </span>
      ) : !status.exact ? (
        <span
          className="ov-tip text-[12px] text-[var(--ov-text-3)]"
          title={
            afterHyde
              ? `From ${GHS_POP_FROM}, people are GHS-POP (JRC) maps every 10 years and 2025, scaled to UN World Population Prospects totals. This year is estimated between ${calendarLabel(status.y0)} and ${calendarLabel(status.y1)}.`
              : `HYDE gives data every 1,000 years before 1 CE and every 100 years after. This year is estimated between ${calendarLabel(status.y0)} and ${calendarLabel(status.y1)}.`
          }
        >
          estimated
        </span>
      ) : null}
      {loading && (
        // Not a live region: it comes and goes all through a drag, and would talk over the readout.
        <span
          className="self-center"
          title={`Loading ${loading[0] === loading[1] ? calendarLabel(loading[0]) : `${calendarLabel(loading[0])}–${calendarLabel(loading[1])}`} data. The map shows the nearest data it has until it arrives.`}
        >
          <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--ov-data)] motion-reduce:animate-none" />
          <span className="sr-only">Loading data</span>
        </span>
      )}
      {note && <MomentNote note={note} onMoment={onMoment} />}
    </div>
  );
  return (
    <>
      {readout}
      <Announcement text={spoken} />
    </>
  );
}

/** Reads `text` out once it has stood still, not on every frame of a drag or a slide. Says nothing of the year first drawn; a
 * link's own year arrives just after that, so it is read out once. */
function Announcement({ text }: { text: string }) {
  const [first] = useState(text);
  const [said, setSaid] = useState('');
  useEffect(() => {
    if (!said && text === first) return;
    const timer = setTimeout(() => setSaid(text), SETTLED_MS);
    return () => clearTimeout(timer);
  }, [text, first, said]);
  return (
    <span role="status" className="sr-only" data-testid="readout-spoken">
      {said}
    </span>
  );
}

/** A moment in one line, cut short where there is no room; the whole of it, with its source, is the hover text (a tap on a touch screen). */
function MomentNote({
  note,
  onMoment,
}: {
  note: Moment;
  onMoment?: (moment: Moment) => void;
}) {
  const { earlier, later } = momentsBeside(note);
  const arrow = (to: Moment | null, label: string, icon: ReactNode) =>
    onMoment && (
      <button
        type="button"
        disabled={!to}
        aria-label={to ? `${label}: ${to.label}` : `No ${label.toLowerCase()}`}
        title={to?.label}
        onClick={() => to && onMoment(to)}
        className="ov-icon-btn -my-2 h-7 w-7 shrink-0 self-center disabled:opacity-30 pointer-coarse:-my-3.5"
      >
        {icon}
      </button>
    );
  return (
    <div
      className="ml-auto flex min-w-0 items-baseline gap-1"
      data-testid="moment-note"
    >
      {arrow(earlier, 'Earlier moment', <EarlierIcon />)}
      <p
        className="ov-tip min-w-0 truncate text-[13px] text-[var(--ov-text-2)]"
        title={`${note.label}, ${agoLabel(note.year)}: ${note.note} (${note.source})`}
      >
        <span className="font-semibold text-[var(--ov-amber)]">
          {note.label}
        </span>
        <span className="max-sm:hidden"> {note.note}</span>
      </p>
      {arrow(later, 'Later moment', <LaterIcon />)}
    </div>
  );
}
