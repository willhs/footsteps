'use client';

// The address follows the map: once the view has rested, it is written over the current history entry (lib/address.ts). Moving
// never adds an entry, so Back and Forward step between the addresses opened, each as it was left. Nothing is written until
// the visitor acts, so a visit that only looks keeps the address it came with.
import { useEffect, useRef } from 'react';
import { ADDRESS_SETTLE_MS, linkView, openingView, replaceAddress, writeView, type SharedView } from '@/lib/address';
import { flags } from '@/lib/flags';
import type { Page } from '../mapState/usePage';
import type { View } from '../mapState/useView';

/** What a visitor does before anything can move by their hand: press, scroll or type. Assistive technology may send only the
 * `click` or `input` that follows. */
const VISITOR_ACTS = ['pointerdown', 'wheel', 'keydown', 'click', 'input'] as const;

/** What a link to this moment would say (lib/address.ts). */
export function sharedView(page: Page, view: View): SharedView {
  const { latitude, longitude, zoom } = view.ctx.view;
  return { year: page.time, latitude, longitude, zoom, hour: view.sun.linkHour, sun: view.sun.linkSun, globe: page.flags.globe };
}

/** Two views a link would write the same way give the same words. */
const saidAs = (view: SharedView) => JSON.stringify(linkView(view));

/** Whether the visitor has done anything on this page yet. */
function useHasActed() {
  const acted = useRef(false);
  useEffect(() => {
    const act = () => {
      acted.current = true;
    };
    // Captured, so a control that keeps its event to itself still counts.
    const options = { capture: true, passive: true };
    for (const type of VISITOR_ACTS) window.addEventListener(type, act, options);
    return () => {
      for (const type of VISITOR_ACTS) window.removeEventListener(type, act, options);
    };
  }, []);
  return acted;
}

export default function useSharedAddress(page: Page, map: View): void {
  const view = sharedView(page, map);
  const said = saidAs(view);
  const latest = useRef(view);
  latest.current = view;
  const acted = useHasActed();
  /** The view last accounted for: at first, the one the address opens for anyone. */
  const inAddress = useRef<string | null>(null);
  useEffect(() => {
    // Without the saved globe: a globe the address does not say is written too.
    const opened = openingView(flags(), false);
    inAddress.current ??= saidAs(opened);
    const timer = setTimeout(() => {
      if (said === inAddress.current) return;
      inAddress.current = said;
      // Before the visitor acts, a change is the map's own: it holds a link's centre or zoom to what this screen can show (not
      // past a pole). The link stays as it was sent. A globe this browser remembered was the visitor's choice: it is written.
      if (!acted.current && latest.current.globe === opened.globe) return;
      replaceAddress((url) => writeView(url, latest.current));
    }, ADDRESS_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [said, acted]);
}
