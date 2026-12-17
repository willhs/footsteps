// Fields, gardens, terraces, corrals, grazed grass and worn paths round the groups in view (`?fields=0` off; layers/fields.ts generates them,
// layers/fieldsDrape.ts drapes them on a tile), fading in with the people as the dwellings do.
import { SimpleMeshLayer } from '@deck.gl/mesh-layers';
import { BLOCK_M, type LandPatch } from '../fields';
import { drapeLand, tileLandKey, type DrapedMesh } from '../fieldsDrape';
import { FIELD_DETAIL, FLAT_MATERIAL, groundShading, standingLight } from './look';
import type { CloseUpContext, GroundTile, TileFeature } from './tileFeature';

/** The land in view; `key` changes with the patches, so a tile drapes them again only then. */
export type LandSet = { key: string; patches: readonly LandPatch[] };
/** A tile's draped land: the shapes' mesh, and the ground mesh with washes painted in (null: none, draw the plain ground). `tileKey`: the
 * tile's own patches and ground it was draped from. */
type Draped = { tileKey: string; solid: object | null; ground: object | null };

/** A field block (fields.ts BLOCK_M) narrower than this many screen pixels on a tile: the tile is not draped, the haze and the ground's own
 * colour stand in, and panning does not spend frames draping land nobody can make out. */
export const LAND_MIN_PX = 1.5;

const meshProp = (m: DrapedMesh | null) =>
  m && {
    attributes: {
      positions: { value: m.positions, size: 3 },
      normals: { value: m.normals, size: 3 },
      colors: { value: m.colors, size: 3 },
      texCoords: { value: m.texCoords, size: 2 },
    },
    indices: { value: m.indices, size: 1 },
  };

/** The tile's fields, draped once per tile and land set under the frame budget, then reused: the shapes' mesh, and the ground mesh again
 * with the washes (grazed grass) painted into its colours. Undefined while the budget is spent: the tile keeps its last fields until its
 * turn comes, so they never blink out while the time moves. */
function drape(land: LandSet, { data, bbox, index, ground }: GroundTile, ctx: CloseUpContext, stale: Draped | undefined) {
  const t0 = performance.now();
  if (!ctx.budget.left(t0)) {
    ctx.redraw();
    return undefined;
  }
  // A new set in view, but this tile's own patches may be the same: then keep its drape.
  const tileKey = `${tileLandKey(land.patches, bbox)}|${ground.key}`;
  if (stale && stale.tileKey === tileKey) {
    ctx.budget.spend(t0);
    return { value: stale };
  }
  const mesh = drapeLand(data.heights, bbox, index.z, land.patches, ctx.world);
  let painted: object | null = null;
  if (mesh.paint) {
    const { weight, rgb } = mesh.paint;
    const colors = ground.mesh.colors.slice();
    for (let v = 0; v < weight.length; v++) {
      const w = weight[v];
      if (w > 0) for (let c = 0; c < 3; c++) colors[v * 3 + c] += (rgb[v * 3 + c] - colors[v * 3 + c]) * w;
    }
    const base = ground.meshProp as { attributes: Record<string, unknown>; indices: unknown };
    painted = { attributes: { ...base.attributes, colors: { value: colors, size: 3 } }, indices: base.indices };
  }
  ctx.budget.spend(t0);
  return { value: { tileKey, solid: meshProp(mesh.solid), ground: painted } };
}

export function landFeature(land: LandSet | null): TileFeature<Draped> {
  return {
    id: 'land',
    triggers: () => [land?.key],
    wants: (tile) => Boolean(land?.patches.length) && tile.px20() * (BLOCK_M / 20) >= LAND_MIN_PX,
    // Keyed by the tile's ground mesh as drawn (it may still be an older year's, waiting for the budget): the washes are painted into it.
    buildKey: (tile) => `${land!.key}|${tile.ground.key}`,
    build: (tile, ctx, stale) => drape(land!, tile, ctx, stale),
    /** The ground again with the washes painted in (the same vertices as the ground, so it lies exactly on it and wins the depth test, drawn
     * after it), then the draped shapes. */
    layers({ id, bbox }, d, ctx) {
      const fade = ctx.peopleFade;
      if (!d || fade <= 0) return [];
      const part = (name: string, mesh: object, extra: object) =>
        new SimpleMeshLayer<{ p: [number, number, number] }>({
          ...ctx.subLayerProps(`${id}-${name}`),
          id: `${id}-${name}`,
          data: [{ p: [bbox.west, bbox.south, 0] }],
          getPosition: (p) => p.p,
          getColor: [255, 255, 255],
          _instanced: false,
          mesh: mesh as never,
          opacity: fade,
          material: FLAT_MATERIAL,
          pickable: false,
          ...extra,
        });
      return [
        // The painted ground is the ground mesh again, so it takes the ground's own shading (lit and hazed with ?sky=1, weather);
        // the shapes take the sky's light and haze (SkyTint), so they do not glow over a dark or hazed ground.
        ...(d.ground ? [part('land-paint', d.ground, {
          ...groundShading(ctx),
          parameters: { depthWriteEnabled: false, depthCompare: 'less-equal' },
        })] : []),
        ...(d.solid ? [part('land', d.solid, {
          ...standingLight(ctx, [FIELD_DETAIL]),
          weatherRef: ctx.weather ? ctx.weatherRef : null,
          parameters: { depthWriteEnabled: true, depthCompare: 'less-equal', depthBias: -2, depthBiasSlopeScale: -2 },
        })] : []),
      ];
    },
  };
}
