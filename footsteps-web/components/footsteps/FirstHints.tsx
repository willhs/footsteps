'use client';

import { useEffect, useRef, useState } from 'react';
import { flags } from '@/lib/flags';
import { doneNow, hintsToShow, readUsed, writeUsed, type Doing, type HintId } from '@/lib/hints';

/**
 * A new visitor's one-line hints (lib/hints.ts). Mounted with the map, so what it first sees is the opening view.
 * Nothing here takes the pointer. `?hints=0` turns them off.
 */
export default function FirstHints({ time, zoom, personOpen, someoneOnScreen }: Omit<Doing, 'openingTime' | 'openingZoom'> & { someoneOnScreen: boolean }) {
  const opening = useRef({ time, zoom });
  // Null until the browser's memory is read, so a returning visitor never sees them flash.
  const [used, setUsed] = useState<ReadonlySet<HintId> | null>(null);
  useEffect(() => {
    if (flags().enabled('hints')) setUsed(readUsed(window.localStorage));
  }, []);

  const done = doneNow({ time, openingTime: opening.current.time, zoom, openingZoom: opening.current.zoom, personOpen }).join();
  useEffect(() => {
    if (!used) return;
    const fresh = (done ? (done.split(',') as HintId[]) : []).filter((id) => !used.has(id));
    if (!fresh.length) return;
    const next = new Set([...used, ...fresh]);
    writeUsed(window.localStorage, next);
    setUsed(next);
  }, [done, used]);

  const hints = used ? hintsToShow(used, someoneOnScreen) : [];
  if (!hints.length) return null;
  return (
    // Quiet pills: in the card stack on a narrow screen; where the stack (360 px) leaves the middle free, centred just above
    // the timeline. `ov-hints` is the phone sheet's handle on them (components/ui/PhoneSheet.css).
    <ul
      className="ov-hints flex shrink-0 flex-col items-start gap-[6px] min-[1040px]:fixed min-[1040px]:left-1/2 min-[1040px]:bottom-[calc(var(--ov-timeline-h)+8px)] min-[1040px]:items-center min-[1040px]:[transform:translateX(-50%)]"
      aria-label="Things to try"
      data-testid="first-hints"
    >
      {hints.map((hint) => (
        <li
          key={hint.id}
          data-hint={hint.id}
          className="rounded-[var(--ov-radius-pill)] border border-[var(--ov-border)] bg-[var(--ov-surface)] px-[12px] py-[3px] text-[12px] text-[var(--ov-text-2)]"
        >
          {/* As ClickOrTap: CSS picks the words for the pointer in use. */}
          <span className="pointer-coarse:hidden">{hint.mouse}</span>
          <span className="hidden pointer-coarse:inline">{hint.touch}</span>
        </li>
      ))}
    </ul>
  );
}
