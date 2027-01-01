'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import useDebouncedFlag from '@/components/footsteps/hooks/useDebouncedFlag';
import { AT_REST, MIN_HOLD_MS, isPanKey, stepPan } from '@/lib/keyboardPan';
import { readCamera, type ViewState } from '@/lib/address';
import { flags } from '@/lib/flags';
import { limitView, movementBetween, type ReportedView } from '@/lib/viewLimits';

/** How long the map still counts as zooming or panning after the last movement. */
const ZOOM_SETTLE_MS = 800;
const PAN_SETTLE_MS = 600;

/** The map's view, held to its limits (lib/viewLimits.ts), and moved by the WASD keys (lib/keyboardPan.ts). */
export default function useGlobeViewState() {
  // The page snapshot's view (the URL's lat/lon/zoom, else the opening view). Since 9bd8879 this reads the URL on the first render;
  // safe because FootstepsViz mounts only after app/page.tsx's effect (`started`), so it is never in the static HTML.
  const [viewState, setViewState] = useState<ViewState>(() => readCamera(flags()));
  const viewStateRef = useRef<ViewState>(viewState);

  // Apply optional QA/deep-link state after hydration. Example:
  // ?lat=28.6&lon=77.2&zoom=8
  useLayoutEffect(() => {
    const initial = readCamera(flags());
    viewStateRef.current = initial;
    setViewState(initial);
  }, []);

  const [isZooming, triggerZoom] = useDebouncedFlag(ZOOM_SETTLE_MS);
  const [isPanning, triggerPan] = useDebouncedFlag(PAN_SETTLE_MS);

  const isZoomingRef = useRef(isZooming);
  useEffect(() => {
    isZoomingRef.current = isZooming;
  }, [isZooming]);

  const onViewStateChange = useCallback(
    ({ viewState: reported }: { viewState: ReportedView }) => {
      const next = limitView(reported);
      const { zoomed, panned } = movementBetween(viewStateRef.current, next, isZoomingRef.current);
      viewStateRef.current = next;
      setViewState(next);
      if (zoomed) triggerZoom();
      if (panned) triggerPan();
    },
    [triggerZoom, triggerPan],
  );

  useKeyboardPan(viewStateRef, onViewStateChange);

  return { viewState, isZooming, isPanning, onViewStateChange };
}

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

/** The listeners and the frame loop of the WASD pan. */
function useKeyboardPan(
  viewStateRef: React.MutableRefObject<ViewState>,
  onViewStateChange: (p: { viewState: ReportedView }) => void,
) {
  const changeRef = useRef(onViewStateChange);
  changeRef.current = onViewStateChange;
  useEffect(() => {
    const held = new Set<string>();
    const pressedAt = new Map<string, number>();
    let fast = false;
    let velocity = AT_REST;
    let frame = 0;
    let last = 0;

    const tick = (now: number) => {
      const next = stepPan({ view: viewStateRef.current, velocity }, { held, fast }, (now - last) / 1000);
      last = now;
      velocity = next.velocity;
      if (next.resting) {
        frame = 0;
        return;
      }
      changeRef.current({ viewState: next.view });
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const down = (e: KeyboardEvent) => {
      fast = e.shiftKey;
      // macOS sends no key-up for a letter released while Cmd is held, so Cmd lets go of them all. One still held
      // afterwards comes back with its own key repeats.
      if (e.metaKey) held.clear();
      if (!isPanKey(e.code) || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      e.preventDefault();
      if (!e.repeat) pressedAt.set(e.code, performance.now());
      held.add(e.code);
      start();
    };
    const up = (e: KeyboardEvent) => {
      fast = e.shiftKey;
      const code = e.code;
      const at = pressedAt.get(code) ?? 0;
      const left = MIN_HOLD_MS - (performance.now() - at);
      // Only release if the key wasn't pressed again in the meantime.
      if (left > 0) setTimeout(() => pressedAt.get(code) === at && held.delete(code), left);
      else held.delete(code);
    };
    const clear = () => held.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
      cancelAnimationFrame(frame);
    };
  }, [viewStateRef]);
}
