// Biome trees (`?trees=0` off; layers/TreeLayer.ts, lib/trees.ts): placed once per tile and ground key, thinned with distance on the GPU,
// hidden in the clearings round the homes in view, with their crowns' shadows first from SHADOW_ZOOM. The tree code loads on first use.
import type { Bbox } from '@/lib/close3d';
import type { TreeClearing, TreeInstance } from '@/lib/trees';
import { SHADOW_DEPTH, SHADOW_ZOOM, standingLight } from './look';
import { withSnowLine, type CloseUpContext, type TileFeature } from './tileFeature';

type TreeModule = typeof import('../TreeLayer');
/** A tile's trees: candidates by ground key (in random order, so a prefix is an even subsample) and which stand in the current clearings.
 * `rank` changes identity only when the tile's clearings do, so deck rebuilds that one attribute and nothing else. */
type TileTrees = { trees: TreeInstance[]; clearingsKey: string; rank: (t: TreeInstance, info: { index: number }) => number };

/** Trees are drawn from this zoom. */
export const TREES_FROM_ZOOM = 11;
const NO_CLEARINGS: readonly TreeClearing[] = [];

let loaded: TreeModule | null = null;
let loading = false;

/** The clearings whose reach (radius plus the largest crown, as clearedMask) touches a tile's box. */
export function clearingsNear(clearings: readonly TreeClearing[], bbox: Bbox): readonly TreeClearing[] {
  const out: TreeClearing[] = [];
  for (const c of clearings) {
    const reach = c.radius + 20;
    const dx = reach / (111320 * Math.max(0.01, Math.cos((c.position[1] * Math.PI) / 180)));
    const dy = reach / 110540;
    if (c.position[0] + dx >= bbox.west && c.position[0] - dx <= bbox.east && c.position[1] + dy >= bbox.south && c.position[1] - dy <= bbox.north) out.push(c);
  }
  return out;
}

/** Coarse camera key: tree LOD is re-judged per tile when the camera moves enough to change it, not every frame. */
function treeViewKey(v: CloseUpContext['viewport']): string {
  return `${Math.round(v.longitude * 400)},${Math.round(v.latitude * 400)},${Math.round((v.bearing ?? 0) / 10)},${Math.round((v.pitch ?? 0) / 5)}`;
}

/** `clearings`: round the homes in view (lib/closeUp.ts standingOnGround). `module`: the tree code, when the caller has it (tests). */
export function treeFeature(clearings: readonly TreeClearing[] = NO_CLEARINGS, module: TreeModule | null = null): TileFeature<TileTrees> {
  const current = () => module ?? loaded;
  const clearKey = () => current()?.clearingsKey(clearings) ?? '';
  const share = (px20: number, ctx: CloseUpContext) => (ctx.zoom >= TREES_FROM_ZOOM && current() ? current()!.treeLodShare(px20) : 0);
  return {
    id: 'trees',
    prepare(redraw) {
      if (current() || loading) return;
      loading = true;
      import('../TreeLayer').then((m) => {
        loaded = m;
        redraw();
      });
    },
    triggers: (ctx) => [clearKey(), current(), treeViewKey(ctx.viewport)],
    wants: (tile, ctx) => share(tile.px20(), ctx) > 0,
    build: ({ data, bbox, index: { x, y, z } }, ctx) => ({
      value: { trees: current()!.treesForTile(data.heights, bbox, [x, y, z], ctx.world, withSnowLine(ctx.ground, data)), clearingsKey: '', rank: () => 0 },
    }),
    layers(tile, cached, ctx) {
      const m = current();
      if (!cached || !m) return [];
      const { default: TreeLayer, clearedMask, TREE_MAPPING } = m;
      // Only the clearings that reach this tile count: panning changes the homes in view (and so the list) all the time, and
      // every tile used to redo its mask and re-upload its trees' ranks; now only the tiles whose own clearings changed do.
      const all = clearKey();
      const here = all ? clearingsNear(clearings, tile.bbox) : NO_CLEARINGS;
      const tileClearKey = all && here.length ? m.clearingsKey(here) : '';
      if (cached.clearingsKey !== tileClearKey) {
        const mask = clearedMask(cached.trees, here);
        const n = cached.trees.length;
        cached.rank = (_t, { index }) => (mask[index] ? 2 : index / n);
        cached.clearingsKey = tileClearKey;
      }
      const lodShare = share(tile.px20(), ctx);
      const id = tile.id;
      // The same data array every frame, so deck keeps the instance buffers; distance thinning is a uniform (TreeLayer).
      // First the crowns' shadows on the ground (from above, by day: lib/sunShadow.ts), then the crowns.
      const out = [];
      if (ctx.zoom >= SHADOW_ZOOM) out.push(new TreeLayer({
        ...ctx.subLayerProps(`${id}-tree-shadows`),
        id: `${id}-tree-shadows`, data: cached.trees, shadow: true,
        iconAtlas: '/trees/atlas.webp', iconMapping: TREE_MAPPING,
        getIcon: t => `${t.kind}-${t.variant}`, getPosition: t => t.position,
        getSize: t => t.height, getColor: t => t.tint, sizeUnits: 'meters',
        getRank: cached.rank, lodShare, updateTriggers: { getRank: cached.clearingsKey },
        billboard: true, alphaCutoff: 0, pickable: false,
        parameters: SHADOW_DEPTH,
      }));
      out.push(new TreeLayer({
        ...ctx.subLayerProps(`${id}-trees`),
        id: `${id}-trees`, data: cached.trees,
        iconAtlas: '/trees/atlas.webp', iconMapping: TREE_MAPPING,
        getIcon: t => `${t.kind}-${t.variant}`, getPosition: t => t.position,
        getSize: t => t.height, getColor: t => t.tint, sizeUnits: 'meters',
        getRank: cached.rank, lodShare, updateTriggers: { getRank: cached.clearingsKey },
        billboard: true, alphaCutoff: 0.25, pickable: false,
        ...standingLight(ctx),
        parameters: { depthWriteEnabled: true, depthCompare: 'less-equal' },
      }));
      return out;
    },
  };
}
