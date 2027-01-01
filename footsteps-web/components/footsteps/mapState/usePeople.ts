// Who is on the map: our own groups and people, other kinds of human, their firelight and their names.
import { useEffect, useMemo, useState } from 'react';
import useGridLayer from '../hooks/useGridLayer';
import useNameBook from '../hooks/useNameBook';
import useOtherHumansLayer from '../hooks/useOtherHumansLayer';
import usePresenceLayers from '../hooks/usePresenceLayers';
import { VILLAGE_ZOOM, villageVisibility } from '../layers/mapLabels';
import { tagVisibility } from '../layers/personTags';
import type { Opened } from './useOpened';
import type { Page } from './usePage';
import type { View } from './useView';

export default function usePeople({ time, year, flags }: Page, { ctx, closeUp }: View, { selection }: Opened) {
  const { zoom } = ctx.view;
  // Other kinds of human (Neanderthals, Denisovans, ...): ?humans=0 or "What to draw" turns it off.
  const otherHumans = useOtherHumansLayer({ enabled: flags.humans, time, ctx, banks: closeUp.banks });
  // Imagined names (lib/names.ts) on the map and the cards: ?names=0 turns them off. The library and its sound data load once a name
  // is about to show: close enough for village names, or a person opened.
  const names = useNameBook(flags.names && (zoom >= VILLAGE_ZOOM.from || !!selection?.person));

  /** How many groups (or cells) the year has. */
  const [marks, setMarks] = useState(0);
  const { layers, people, blend, loading, ...groups } = useGridLayer({
    year,
    time,
    mode: flags.renderMode,
    ctx,
    ...closeUp.people,
    nameVillages: flags.names && !ctx.globe && zoom > VILLAGE_ZOOM.from,
    setFeatureCount: setMarks,
  });
  useEffect(() => setMarks(0), [year]);

  const firelight = usePresenceLayers({ enabled: flags.renderMode === 'auto', time, view: ctx.view, far: blend.glow });
  // Other kinds of human walk, and get name tags, like our own.
  const walkers = useMemo(() => (otherHumans.people.length ? [...people, ...otherHumans.people] : people), [people, otherHumans.people]);

  return {
    ...groups,
    /** The groups' or cells' own layers (mapLayers.ts draws them). */
    layers,
    /** How far each look is faded in at this zoom (hooks/peopleView.ts). */
    blend,
    marks,
    otherHumans,
    firelight: firelight.layers,
    walkers,
    names,
    /** Tags fade in with the drawn camera's zoom (layers/personTags.ts; ?tags=0 off), village names with the view's (layers/mapLabels.ts). */
    personTagOpacity: flags.tags && !ctx.globe ? tagVisibility(ctx.camera.zoom) * blend.people : 0,
    villageNameOpacity: villageVisibility(zoom) * blend.units,
    /** The data years still loading: the groups', and theirs or the firelight's. */
    groupsLoading: loading,
    loading: loading ?? firelight.waiting,
  };
}

export type People = ReturnType<typeof usePeople>;
