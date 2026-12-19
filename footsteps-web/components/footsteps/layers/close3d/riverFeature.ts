// Present-day rivers (Natural Earth 10m, lib/rivers.ts) draped on each ground tile; on by default, `?rivers=0` off. Built once per tile and
// ground key: the sea level, past water and ice decide where they break.
import { PathLayer } from '@deck.gl/layers';
import { loadRivers, riversForTile, RIVER_MIN_PX, RIVER_RGB, type RiverPath, type Rivers } from '@/lib/rivers';
import { standingLight } from './look';
import type { TileFeature } from './tileFeature';

let loaded: Rivers | null = null;
let loading = false;

/** `rivers`: the decoded file, when the caller has it (tests); otherwise it is loaded on first use. */
export function riverFeature(rivers: Rivers | null = null): TileFeature<RiverPath[]> {
  const current = () => rivers ?? loaded;
  return {
    id: 'rivers',
    prepare(redraw) {
      if (current() || loading) return;
      loading = true;
      loadRivers()
        .then((r) => {
          loaded = r;
          redraw();
        })
        // Not tried again on this page: the close-up draws on without them.
        .catch((error) => console.warn('[rivers] failed to load', error));
    },
    triggers: () => [current()],
    wants: () => current() !== null,
    build: (tile, ctx) => ({ value: riversForTile(current()!, tile.data.heights, tile.bbox, ctx.world, ctx.ground) }),
    layers(tile, paths, ctx) {
      if (!paths?.length) return [];
      return [
        new PathLayer<RiverPath>({
          ...ctx.subLayerProps(`${tile.id}-rivers`),
          id: `${tile.id}-rivers`,
          data: paths,
          getPath: (p) => p.path,
          getWidth: (p) => p.width,
          widthUnits: 'meters',
          widthMinPixels: RIVER_MIN_PX,
          getColor: RIVER_RGB,
          jointRounded: true,
          capRounded: true,
          pickable: false,
          // Lit and hazed like the rest of the ground. This replaces the inherited night shade, which SkyTint already covers.
          ...standingLight(ctx),
          parameters: { depthWriteEnabled: true, depthCompare: 'less-equal' },
        }),
      ];
    },
  };
}
