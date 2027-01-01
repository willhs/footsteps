'use client';

// A finger cannot hover: tapping anything with a `title=` explanation shows it here (docs/ops/mobile.md). One listener for the
// whole page, so a new titled note is readable by touch without code of its own. A mouse keeps its own tooltips.
import { useEffect, useState } from 'react';
import { titledAt } from '@/lib/touchTitle';

/** A finger that moved further than this was scrolling or panning, CSS pixels. */
const TAP_SLOP_PX = 10;
/** The dial is dragged, and its explanation is wanted then too. */
const DRAGGED_AND_EXPLAINED = '[role="slider"]';
/** The note's widest, and the room kept from the screen's edges, CSS pixels. */
const NOTE_WIDTH_PX = 300;
const EDGE_PX = 12;
const GAP_PX = 6;

type Note = { text: string; left: number; width: number } & ({ top: number } | { bottom: number });

/** Below the touched element in the top half of the screen, above it in the bottom half, so it is never off screen. */
function noteFor(el: HTMLElement): Note {
  const r = el.getBoundingClientRect();
  const width = Math.min(NOTE_WIDTH_PX, window.innerWidth - 2 * EDGE_PX);
  const left = Math.max(EDGE_PX, Math.min(window.innerWidth - width - EDGE_PX, r.left));
  const text = el.title;
  return r.top + r.height / 2 < window.innerHeight / 2
    ? { text, left, width, top: r.bottom + GAP_PX }
    : { text, left, width, bottom: window.innerHeight - r.top + GAP_PX };
}

export default function TouchTitles() {
  const [note, setNote] = useState<Note | null>(null);

  useEffect(() => {
    let from: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
      // Any new touch or click puts the last note away.
      setNote(null);
      from = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY };
    };
    // pointerup, not click: iOS Safari gives a delegated click only to elements it thinks are clickable.
    const up = (e: PointerEvent) => {
      const start = from;
      from = null;
      const el = start && titledAt(e.target);
      if (!el) return;
      const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
      if (moved > TAP_SLOP_PX && !el.matches(DRAGGED_AND_EXPLAINED)) return;
      setNote(noteFor(el));
    };
    // Capture: the cards stop some events from bubbling.
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointerup', up, true);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointerup', up, true);
    };
  }, []);

  if (!note) return null;
  const { text, ...place } = note;
  return (
    <div role="status" data-testid="touch-title" className="ov-panel ov-panel-strong ov-note pointer-events-none fixed z-50 text-[var(--ov-text-2)]" style={place}>
      {text}
    </div>
  );
}
