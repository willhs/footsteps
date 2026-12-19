'use client';

// The page's flags (lib/pageFlags.ts) and the saved globe/map choice, read once after mount: the static HTML and the first client
// render both use FIRST_RENDER_FLAGS, or React throws hydration error #418. Flags are only ever read on the client.
import { useCallback, useEffect, useState } from 'react';
import { flags } from '@/lib/flags';
import { FIRST_RENDER_FLAGS, readPageFlags, type PageFlags } from '@/lib/pageFlags';
import { getViewMode, setViewMode } from '@/lib/viewModeStore';
import type { PeopleMode } from './peopleView';

/** The choices the page changes without a reload: the globe (saved in a cookie), other humans (Features menu), the debug mode button. */
export type PageChoices = PageFlags & { globe: boolean };

export default function usePageFlags(): {
  page: PageChoices;
  setGlobe: (globe: boolean) => void;
  setHumans: (on: boolean) => void;
  setRenderMode: (next: (mode: PeopleMode) => PeopleMode) => void;
} {
  const [page, setPage] = useState<PageChoices>({ ...FIRST_RENDER_FLAGS, globe: false });
  useEffect(() => setPage({ ...readPageFlags(flags()), globe: getViewMode() }), []);
  const setGlobe = useCallback((globe: boolean) => {
    setPage((p) => ({ ...p, globe }));
    setViewMode(globe);
  }, []);
  const setHumans = useCallback((humans: boolean) => setPage((p) => ({ ...p, humans })), []);
  const setRenderMode = useCallback((next: (mode: PeopleMode) => PeopleMode) => setPage((p) => ({ ...p, renderMode: next(p.renderMode) })), []);
  return { page, setGlobe, setHumans, setRenderMode };
}
