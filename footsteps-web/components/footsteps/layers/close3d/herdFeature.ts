// Herd animals standing on the ground (`?herds=1`; herds.ts says which and where, HerdLayer.ts draws them): one instanced layer per
// tile, stood once per tile and herd set, never where the year's world (lib/worldAt.ts) says sea, past water or ice.
import { EXAGGERATION, type Bbox } from '@/lib/close3d';
import { herdFade } from '@/lib/closeUp';
import { groundAt } from '@/lib/demTiles';
import type { WorldAt } from '@/lib/worldAt';
import HerdLayer, { type StandingAnimal } from '../HerdLayer';
import { ROAM_M, type Animal, type HerdSet } from '../herds';
import { offsetByMetres } from '../households';
import { standingLight } from './look';
import type { TileFeature } from './tileFeature';

/** Metres lifted above the ground, as the dwellings' floors are. */
const HERD_LIFT_M = 1;
/** Dry this far round its spot, metres: the wander and the animal as it is drawn. */
const DRY_M = ROAM_M + 5;
const AROUND = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Every animal inside a tile, lifted to the ground there. One whose spot, or anywhere DRY_M round it, is sea, past water or ice is
 * left out (a neighbouring point beyond the tile's edge is judged at the spot's own height). */
export function herdOn(heights: Float32Array, bbox: Bbox, animals: readonly Animal[], world: WorldAt): StandingAnimal[] {
  const out: StandingAnimal[] = [];
  for (const animal of animals) {
    const [lon, lat] = animal.position;
    const h = groundAt(heights, bbox, lon, lat);
    if (h === null) continue;
    const dry = AROUND.every(([x, y]) => {
      const [alon, alat] = offsetByMetres(lon, lat, x * DRY_M, y * DRY_M);
      return !world.wet(alon, alat, groundAt(heights, bbox, alon, alat) ?? h);
    });
    if (dry) out.push({ ...animal, position: [lon, lat, h * EXAGGERATION + HERD_LIFT_M] });
  }
  return out;
}

export function herdFeature(herds: HerdSet): TileFeature<StandingAnimal[]> {
  return {
    id: 'herds',
    triggers: () => [herds.key],
    wants: () => herds.animals.length > 0,
    buildKey: (_tile, ctx) => `${herds.key}|${ctx.groundKey}`,
    build: ({ data, bbox }, ctx) => ({ value: herdOn(data.heights, bbox, herds.animals, ctx.world) }),
    layers({ id }, standing, ctx) {
      const opacity = herdFade(ctx.zoom);
      if (!standing?.length || opacity <= 0) return [];
      return [
        new HerdLayer({
          ...ctx.subLayerProps(`${id}-herds`),
          id: `${id}-herds`,
          data: standing,
          opacity,
          ...standingLight(ctx, ctx.inherited),
          // Drawn over the ground without a depth test, as people are (PeopleLayer.ts): a flat quad would be cut by the ground's bumps
          // and hidden under the draped fields, which lie higher.
          parameters: { depthCompare: 'always', depthWriteEnabled: false },
        }),
      ];
    },
  };
}
