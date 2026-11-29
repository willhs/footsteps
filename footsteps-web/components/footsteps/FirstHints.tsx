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
    <ul className="ov-hints" aria-label="Things to try" data-testid="first-hints">
      {hints.map((hint) => (
        <li key={hint.id} data-hint={hint.id} className="ov-hint">
          {/* As ClickOrTap: CSS picks the words for the pointer in use. */}
          <span className="pointer-coarse:hidden">{hint.mouse}</span>
          <span className="hidden pointer-coarse:inline">{hint.touch}</span>
        </li>
      ))}
    </ul>
  );
}
