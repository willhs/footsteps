// The play button and caption of `?follow=1` (hooks/useFollowDay.ts), above the time bar. Loaded only with the flag (aliveLazy.ts), so what it
// draws on the map goes up through `onLayers`.
import { useEffect } from 'react';
import type { Layer } from '@deck.gl/core';
import { Icon } from '@/components/ui/Icon';
import { formatHour } from '@/lib/timeOfDay';
import { personNamed } from '@/lib/nameId';
import type { NameBook } from '@/lib/nameBook';
import useFollowDay from '../hooks/useFollowDay';
import type { ViewContext } from '../hooks/viewContext';
import type { MapCameraState } from '../views/MapCamera';
import type { Person } from '../layers/peopleGen';

const NOTE = 'Imagined. The pattern of the day is modelled from time-use studies of small-scale societies; this person and their day are invented.';
const BUTTON = 'ov-seg-btn pointer-events-auto border border-[var(--ov-border)]';

/** `target`: who the button would follow (the person opened, else the one featured). */
export default function FollowDay({ ctx, camera, turnDial, target, names, year, onLayers, onFollow }: {
  ctx: ViewContext;
  camera: Pick<MapCameraState, 'onViewStateChange' | 'lift'>;
  turnDial: (hour: number) => void;
  target: Person | null;
  names: NameBook | null;
  year: number;
  onLayers: (layers: Layer[]) => void;
  /** Whose day is on, for the person card. */
  onFollow: (person: Person | null) => void;
}) {
  const { shown, start, stop, layers } = useFollowDay({ ctx, camera, turnDial });
  // The person belongs to their year: on another one the day ends.
  useEffect(() => stop, [year, stop]);
  useEffect(() => onLayers(layers), [layers, onLayers]);
  const followed = shown?.person ?? null;
  useEffect(() => onFollow(followed), [followed, onFollow]);
  const nameOf = (p: Person) => names?.name(personNamed(p), year)?.roman ?? null;
  if (!shown && !target) return null;
  const person = shown?.person ?? target!;
  const name = nameOf(person);
  return (
    <div
      // Clear of the card column on the left: centred on a wide screen, to the right on a middling one. On a phone the button waits under the
      // stats, and the caption takes the column's place (CardColumn hides it while a day plays).
      className={`pointer-events-none absolute z-20 flex justify-center ${shown ? 'max-md:inset-x-0 max-md:bottom-[calc(var(--ov-timeline-h)+8px)]' : 'max-md:left-[var(--ov-left)] max-md:top-[200px]'} md:bottom-[calc(var(--ov-timeline-h)+8px)] md:max-xl:right-[var(--ov-right)] xl:left-1/2 xl:-translate-x-1/2`}
      data-testid="follow-day"
    >
      {!shown ? (
        <button type="button" onClick={() => start(person)} title={NOTE} data-testid="follow-start" className="ov-panel pointer-events-auto px-4 py-2.5 text-[14px] font-medium text-[var(--ov-warm)]">
          <Icon name="play" /> Follow {name ? `${name}’s` : 'their'} day
        </button>
      ) : (
        // Not a live region: its words and hour change the whole time the day plays.
        <div className="ov-panel ov-panel-strong w-[min(420px,92vw)] px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <p className="ov-title text-[var(--ov-warm)]">
              {name ? `${name}, ` : ''}{person.role}, {person.age}
            </p>
            {shown.over ? (
              <div className="flex gap-1.5">
                <button type="button" className={BUTTON} onClick={() => start(person)}>Again</button>
                <button type="button" className={BUTTON} onClick={stop} data-testid="follow-stop">Close</button>
              </div>
            ) : (
              <button type="button" className={BUTTON} onClick={stop} data-testid="follow-stop">Stop</button>
            )}
          </div>
          <p className="ov-body mt-1 text-[var(--ov-text)]" data-testid="follow-words">
            <span className="mr-2 tabular-nums text-[var(--ov-text-3)]">{formatHour(shown.hour)}</span>
            {shown.words[0].toUpperCase() + shown.words.slice(1)}
          </p>
          <div className="mt-2 h-[3px] rounded-full bg-[var(--ov-divider)]">
            <div className="h-full rounded-full bg-[var(--ov-warm)]" style={{ width: `${shown.progress * 100}%` }} />
          </div>
          <p className="ov-note mt-1.5" title={NOTE}>Imagined day, modelled pattern</p>
        </div>
      )}
    </div>
  );
}
