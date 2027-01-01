'use client';

// The herds round the camps and villages in view (`?herds=1`; layers/herds.ts): which animals had reached each place comes from the
// food table. Built once per view box and data year (useGridLayer's `inView`), never per frame. Nothing is fetched while off.
import { useEffect, useMemo, useState } from 'react';
import { animalsAround } from '@/lib/waysOfLife';
import type { RiverBanks } from '@/lib/riverBanks';
// layers/herds.ts is the close-up's (it reads the corral from layers/fields.ts): loaded when the flag is on, not in the first chunk.
import type { LandSet } from '../layers/close3d/landFeature';
import type { HerdSet } from '../layers/herds';
import type { GroupsInView } from '../layers/groupsInView';
import useFood from './useFood';

let herdVersion = 0;

/** `land`: the fields drawn round the groups (useLand), for the villages' grazing strips; null with none drawn. */
export default function useHerds({ enabled, inView, banks, land }: {
  enabled: boolean;
  inView: GroupsInView | null;
  banks: RiverBanks;
  land: LandSet | null;
}): HerdSet | null {
  const food = useFood(enabled, enabled);
  const [code, setCode] = useState<typeof import('../layers/herds') | null>(null);
  useEffect(() => {
    if (enabled) import('../layers/herds').then(setCode).catch((error) => console.warn('[herds] no herds code', error));
  }, [enabled]);
  return useMemo(() => {
    if (!enabled || !inView || !food || !code) return null;
    const { groups, year } = inView;
    const animals = code.herdsForGroups(groups, { animalsAt: (lon, lat) => animalsAround(food, lon, lat, year), banks, land: land?.patches });
    // A new key for every new set: the close-up stands a tile's animals again only when its key changes.
    return { key: `herds${++herdVersion}`, animals };
  }, [enabled, inView, food, code, banks, land]);
}
