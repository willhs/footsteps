'use client';

// The wild herds passing the groups in view (`?wild=1`, lib/wildHerds.ts): which animals can be here comes from the hover card's fauna
// files. Built once per set of groups in view, never per frame. Nothing is fetched while off.
import { createElement, useMemo, useRef, useSyncExternalStore, type ReactElement } from 'react';
import type { Layer } from '@deck.gl/core';
import { wildFade } from '@/lib/closeUp';
import { drawnGroundZ, groundVersion, subscribeGround, wetAt } from '@/lib/demTiles';
import { animClock } from '@/lib/gait';
import { lazy, useLazy } from '@/lib/lazyModule';
import { hash2 } from '@/lib/rng';
import { sunPosition } from '@/lib/sunTime';
import type { WildHerd } from '@/lib/wildHerds';
import type { WorldAt } from '@/lib/worldAt';
import type { Walker } from '../layers/WildHerdLayer';
import { UnitKind } from '../layers/units';
import type { GroupsInView } from '../layers/groupsInView';
import useFauna from './useFauna';
import type { ViewContext } from './viewContext';

const WILD = lazy(async () => {
  const [herds, layer, labels, night] = await Promise.all([
    import('@/lib/wildHerds'), import('../layers/WildHerdLayer'), import('../overlays/WildHerdLabels'), import('../layers/NightExtension'),
  ]);
  return { herds, Layer: layer.default, Labels: labels.default, night: [new night.default()] };
});

/** No more animals than this in one view, in whole herds. */
const MAX_WALKERS = 700;
/** Share of groups a herd passes: every forager band, fewer of those who have cleared and grazed the land round them (imagined). */
const PASSED = { [UnitKind.Band]: 1, [UnitKind.Camp]: 0.5, [UnitKind.Village]: 0.25 } as Record<number, number>;
/** How far out a group's homes reach, metres, for the herd to keep clear of. */
const GROUP_RADIUS_M = { [UnitKind.Band]: 40, [UnitKind.Camp]: 90, [UnitKind.Village]: 260 } as Record<number, number>;
/** Kept this far from a river's water, metres. */
const RIVER_CLEAR_M = 25;

const NONE: readonly WildHerd[] = [];

export default function useWildHerds({ enabled, inView, ctx, world, time, now }: {
  enabled: boolean;
  inView: GroupsInView | null;
  ctx: ViewContext;
  world: WorldAt;
  time: number;
  now: Date;
}): { layers: Layer[]; herds: readonly WildHerd[]; labels: ReactElement | null } {
  const { longitude, latitude, zoom } = ctx.view;
  const code = useLazy(WILD, enabled);
  // One fauna cell for the view: herds are within a few kilometres of its middle, a cell is about 100 km.
  const fauna = useFauna(enabled ? { lon: longitude, lat: latitude } : null, time);
  const faunaKey = fauna?.ids.join() ?? '';
  const ground = useSyncExternalStore(subscribeGround, groundVersion, groundVersion);
  // Each group's herd as first seen, so it does not start again when the view or the ground's tiles change.
  const seen = useRef(new Map<string, { herd: WildHerd | null; world: string }>());
  const herds = useMemo(() => {
    if (!enabled || !code || !fauna || !inView) return NONE;
    const out: WildHerd[] = [];
    let walkers = 0;
    const dry = (lon: number, lat: number) => !wetAt(lon, lat, world) && !world.banks.inRiver(lon, lat, RIVER_CLEAR_M);
    const groups = inView.groups
      .map((g) => ({ g, seed: Math.floor(hash2(Math.round(g.lon * 1e4), Math.round(g.lat * 1e4)) * 2 ** 31) }))
      .filter(({ g, seed }) => hash2(seed, 6999) < (PASSED[g.kind] ?? 0))
      .sort((a, b) => a.seed - b.seed);
    for (const { g, seed } of groups) {
      const key = `${g.lon},${g.lat},${g.kind}|${inView.year}|${faunaKey}`;
      let kept = seen.current.get(key);
      // A herd is placed again only where new ground or a new sea has put its way under water.
      if (!kept || kept.world !== world.key || (kept.herd && !dry(kept.herd.route.lon, kept.herd.route.lat))) {
        const animal = code.herds.passingAnimal(fauna.species, fauna.ids, hash2(seed, 7000));
        const route = animal && code.herds.routePast(g, GROUP_RADIUS_M[g.kind], seed, dry);
        kept = { herd: route ? code.herds.wildHerd(key, animal, route, seed, animClock()) : null, world: world.key };
        seen.current.set(key, kept);
      }
      if (!kept.herd) continue;
      if (walkers + kept.herd.members.length > MAX_WALKERS) break;
      walkers += kept.herd.members.length;
      out.push(kept.herd);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the world by its key, the fauna by its animals
  }, [enabled, code, faunaKey, inView, world.key, ground]);
  const data = useMemo(
    () => herds.flatMap((herd): Walker[] => {
      const position: [number, number, number] = [herd.route.lon, herd.route.lat, ctx.onGround ? drawnGroundZ(herd.route.lon, herd.route.lat) : 0];
      return herd.members.map((member) => ({ herd, member, position }));
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the ground's height changes with its version
    [herds, ctx.onGround, ground],
  );
  const opacity = Math.round(wildFade(zoom) * 40) / 40;
  const layers = useMemo(
    () => (code && data.length && opacity > 0
      ? [new code.Layer({ id: 'wild-herds', data, opacity, extensions: code.night, nightSun: sunPosition(now) } as ConstructorParameters<typeof code.Layer>[0])]
      : []),
    [code, data, opacity, now],
  );
  const shown = opacity > 0 ? herds : NONE;
  return { layers, herds: shown, labels: code && shown.length ? createElement(code.Labels, { herds: shown, ctx }) : null };
}
