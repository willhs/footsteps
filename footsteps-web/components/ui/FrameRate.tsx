'use client';

import { useEffect, useState } from 'react';
import { frameReading } from '@/lib/frameRate';

/** How often the readout changes: long enough to average out single slow frames, short enough to follow a gesture. */
const SAMPLE_MS = 1000;
/** deck.gl's default canvas id. */
const DECK_CANVAS_ID = 'deckgl-overlay';

/** `?fps=1`: frames a second, for reading on a phone that has no developer tools. No blur behind it, so it adds nothing to a frame. */
export default function FrameRate() {
  const [reading, setReading] = useState('… fps');
  useEffect(() => {
    let frames = 0;
    let from = performance.now();
    let request = requestAnimationFrame(function count(now) {
      frames++;
      if (now - from >= SAMPLE_MS) {
        const canvas = document.getElementById(DECK_CANVAS_ID) as HTMLCanvasElement | null;
        if (canvas) setReading(frameReading(frames, now - from, canvas));
        frames = 0;
        from = now;
      }
      request = requestAnimationFrame(count);
    });
    return () => cancelAnimationFrame(request);
  }, []);
  return (
    <output
      data-testid="frame-rate"
      className="pointer-events-none absolute left-1/2 top-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded bg-black/80 px-2 py-1 font-mono text-xs text-white"
    >
      {reading}
    </output>
  );
}
