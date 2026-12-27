// Where each group stands close in: on the bank of a river within reach (lib/campSiting.ts). The marks slide there over SITED_ZOOM,
// long before the people and homes, which are built on the bank, take over from them (peopleView.ts ZOOM.peopleIn): zooming in on a
// mark ends at its camp, not up to 1.5 km (40 px at zoom 12) beside it.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { siteClose } from '@/lib/campSiting';
import { smoothstep } from '@/lib/math';
import type { RiverBanks } from '@/lib/riverBanks';
import { loadRivers, type Rivers } from '@/lib/rivers';
import type { MorphScene, Sited } from '../layers/groupsInView';
import type { MorphPoints } from './unitMorph';
import useHandover from './useHandover';

/** The zooms the slide is spread over. The furthest one (RIVER_REACH_M) is 3 px at its start and 10 px at its end, over two zoom levels. */
export const SITED_ZOOM = { from: 7, full: 9 } as const;

/** The marks with the place each stands close in. */
export function withSited(points: MorphPoints, sited: Sited): MorphPoints {
  const at = points.attributes.getPosition.value;
  const value = new Float32Array(at.length);
  for (let i = 0; i < points.length; i++) value.set(sited(at[i * 2], at[i * 2 + 1], points.info.kind[i]), i * 2);
  return { ...points, attributes: { ...points.attributes, getSited: { value, size: 2 } } };
}

export default function useSited(scene: MorphScene | null, zoom: number, banks: RiverBanks): {
  /** The scene's marks, with their close-in places once the rivers are in and the zoom is near. */
  points: MorphPoints | null;
  /** 0..1, how far the marks have slid. */
  share: number;
  sited: Sited;
} {
  const near = !!scene && zoom > SITED_ZOOM.from;
  const [rivers, setRivers] = useState<Rivers | null>(null);
  useEffect(() => {
    if (!near || rivers) return;
    let live = true;
    loadRivers().then((r) => live && setRivers(r)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [near, rivers]);
  const sited = useCallback<Sited>((lon, lat, kind) => siteClose(rivers, banks, lon, lat, kind), [rivers, banks]);
  const ready = near && !!rivers;
  const points = useMemo(() => (scene ? (ready ? withSited(scene.data, sited) : scene.data) : null), [scene, ready, sited]);
  // Rivers that land after the zoom has passed: the marks ease over rather than jump.
  const landed = useHandover(ready);
  return { points, share: ready ? landed * smoothstep(SITED_ZOOM.from, SITED_ZOOM.full, zoom) : 0, sited };
}
