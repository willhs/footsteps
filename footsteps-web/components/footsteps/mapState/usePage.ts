// What the visitor and the address chose: the moment, the flags, the look, and what is open in the map controls.
import { useEffect, useState } from 'react';
import usePhone from '@/components/ui/usePhone';
import { DEFAULT_RENDER_MODE } from '@/lib/pageFlags';
import { nearestDataYear } from '@/lib/time';
import { showsGroups } from '../hooks/peopleView';
import usePageFlags from '../hooks/usePageFlags';
import type { PanelName } from '../mapControls';

export default function usePage(time: number) {
  // Everything the browser alone knows (query string, cookie) is applied after mount (hooks/usePageFlags.ts): the static HTML and the
  // first client render both use the defaults, or React throws hydration error #418. Which flags are on by default: lib/flagRegistry.js.
  const { page: flags, setGlobe, setLive, setRenderMode } = usePageFlags();
  const { renderMode } = flags;
  const [panel, setPanel] = useState<PanelName | null>(null);
  // Sound switched on in the menu starts at once; an address with `?sound=1` waits for its button (overlays/SoundButton.tsx).
  const [soundChosen, setSoundChosen] = useState(false);
  const phone = usePhone();

  useEffect(() => {
    const url = new URL(window.location.href);
    if (renderMode !== DEFAULT_RENDER_MODE) url.searchParams.set('mode', renderMode);
    else url.searchParams.delete('mode');
    window.history.replaceState(null, '', url);
  }, [renderMode]);

  return {
    time,
    /** Views that can only show whole data years use the nearest one; the glow mixes the two data years either side of `time`. */
    year: nearestDataYear(time),
    flags,
    setGlobe,
    setLive,
    setRenderMode,
    /** The zoom-chosen view (or `?mode=units`) draws groups and people; `?mode=grid` one dot per cell. */
    peopleView: showsGroups(renderMode),
    phone,
    /** The open panel of the map controls (mapControls.tsx). */
    panel,
    setPanel,
    soundChosen,
    setSoundChosen,
  };
}

export type Page = ReturnType<typeof usePage>;
