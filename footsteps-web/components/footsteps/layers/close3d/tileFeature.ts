// The close-up's features as plug-ins on its ground tiles. Close3DLayer (layers/Close3DLayer.ts) loads the elevation tiles and meshes the
// ground; everything else on a tile (rivers, trees, fields, dwellings, ...) is a TileFeature, and the layer only loops over the list it is
// given. Adding a feature is a new TileFeature in close3d/features.ts: no new prop, key segment, cache or branch in Close3DLayer.
//
// A feature, per render of the close-up (one shared CloseUpContext: the year's world and ground, the light, the weather, the view):
//   prepare(redraw)           optional: start a lazy load (a module, a file) and call redraw() when it lands (runs before the
//                             year's ground is in, so the load starts with the tiles)
//   triggers(ctx)             what changes its layers (compared by identity): part of the tile layer's updateTriggers
//   wants(tile, ctx)          optional: whether it draws on this tile now (view dependent: pixels per metre, a loaded module)
//   buildKey(tile, ctx), build(...)  optional: per-tile work cached on the tile under its own key (default: the ground key), rebuilt
//                             only when the key changes
//   layers(tile, built, ctx)  its sublayers for the tile, in draw order
// The tiles' sublayers are the ground first, then each feature's in list order: the list is the draw order.
import type { Layer, LayerExtension } from '@deck.gl/core';
import type { Bbox, Ground, TerrainMesh } from '@/lib/close3d';
import { meanHeight } from '@/lib/close3d';
import type { SceneLight } from '@/lib/sky';
import { smoothSnowLine, type CellHeight } from '@/lib/snowLine';
import type { DetailPixels } from '@/lib/terrainDetail';
import type { WorldAt } from '@/lib/worldAt';
import type { WeatherRef } from '../groundDetail';

/** A loaded elevation tile. `cells`: the 0.5° cells' mean heights the snow line reads (lib/snowLine.ts), loaded with the tile. */
export type TileData = { heights: Float32Array; detail: DetailPixels | null; cells?: CellHeight };

/** A tile's ground mesh. `meshProp` is the SimpleMeshLayer `mesh` object, kept so a re-render passes the same object and nothing is uploaded
 * again. `key` is the CloseUpContext.groundKey it was built for. */
export type GroundMesh = { key: string; mesh: TerrainMesh; meshProp: object };

/** What every feature shares, made once per render of the close-up. */
export type CloseUpContext = {
  /** The year's sea, past water and ice (lib/worldAt.ts): where the ground is water or ice. */
  world: WorldAt;
  /** The year's ground, dressed by the world (ice biome under the ice). */
  ground: Ground;
  /** The ground meshes' key: the year's ground, the world and how the ground is shaded. Per-tile work that reads the ground or the world keys
   * by it. */
  groundKey: string;
  /** The sun clock's light (`?sky=1`), null: none (baked hillshade, no haze). */
  light: SceneLight | null;
  /** The ground shader paints the biome (`?ground=1`). */
  detail: boolean;
  /** The ground shader draws the weather (`?weather=1`). */
  weather: boolean;
  /** The place's weather, the same object every frame (layers/groundDetail.ts). */
  weatherRef: WeatherRef;
  zoom: number;
  /** Metres per screen pixel at the view's centre. */
  mpp: number;
  viewport: { project: (p: number[]) => number[]; longitude: number; latitude: number; bearing?: number; pitch?: number };
  /** The extensions the close-up itself was given (the night shading), for parts that should take them too. */
  inherited: LayerExtension[];
  /** The close-up layer's sublayer props for an id (CompositeLayer.getSubLayerProps). */
  subLayerProps: (id: string) => Record<string, unknown>;
  /** Share 0..1 of the people faded in (they arrive from ZOOM.peopleIn to ZOOM.peopleFull): dwellings and fields fade in with them. */
  peopleFade: number;
  /** The per-frame build budget shared by every tile and feature. */
  budget: BuildBudget;
  /** Render the tiles again next frame: some work waited for the budget, or a lazy load landed. */
  redraw: () => void;
};

/** One ground tile as the features see it. */
export type GroundTile = {
  /** The tile's sublayer id prefix. */
  id: string;
  data: TileData;
  bbox: Bbox;
  index: { x: number; y: number; z: number };
  ground: GroundMesh;
  /** Screen pixels a 20 m thing spans at the tile's point nearest the camera (measured once per tile and render, on first ask). */
  px20: () => number;
};

/** A cached build is reused while its key holds. `build` returning undefined means "not this frame" (over the budget): the tile keeps the
 * last value it had, under its old key, and the feature calls ctx.redraw() to try again. `stale` is that last value. */
export type Built<B> = { value: B } | undefined;

export interface TileFeature<B = unknown> {
  /** Stable name: the build cache and the triggers are kept by it. */
  readonly id: string;
  prepare?(redraw: () => void): void;
  triggers(ctx: CloseUpContext): readonly unknown[];
  wants?(tile: GroundTile, ctx: CloseUpContext): boolean;
  buildKey?(tile: GroundTile, ctx: CloseUpContext): string;
  build?(tile: GroundTile, ctx: CloseUpContext, stale: B | undefined): Built<B>;
  layers(tile: GroundTile, built: B | undefined, ctx: CloseUpContext): Layer[];
}

/** Main-thread milliseconds of mesh building per frame. Tiles that arrive together are built over the next frames instead of in
 * one long task (each tile takes a few ms); a tile not built yet shows the flat map under it for a frame or two. */
const BUILD_BUDGET_MS = 8;
/** A new budget window opens this long after the last one opened (one frame at 60 Hz, a little more). */
const BUILD_WINDOW_MS = 14;

export class BuildBudget {
  private start = -Infinity;
  private spent = 0;

  /** Whether there is time left in this frame's window (opening a new one if the last has passed). */
  left(now: number): boolean {
    if (now - this.start > BUILD_WINDOW_MS) {
      this.start = now;
      this.spent = 0;
    }
    return this.spent < BUILD_BUDGET_MS;
  }

  /** Count the time since `t0` against the window. */
  spend(t0: number): void {
    this.spent += performance.now() - t0;
  }
}

/** The one budget of the page's close-up (its tiles and features all draw on it). */
export const BUDGET = new BuildBudget();

type Entry = { key: string; value: unknown };
/** Per feature id, its builds per tile (dropped with the tile). */
const caches = new Map<string, WeakMap<TileData, Entry>>();

function built<B>(feature: TileFeature<B>, tile: GroundTile, ctx: CloseUpContext): B | undefined {
  if (!feature.build) return undefined;
  let cache = caches.get(feature.id);
  if (!cache) caches.set(feature.id, (cache = new WeakMap()));
  const key = feature.buildKey ? feature.buildKey(tile, ctx) : ctx.groundKey;
  const entry = cache.get(tile.data);
  if (entry && entry.key === key) return entry.value as B;
  const next = feature.build(tile, ctx, entry?.value as B | undefined);
  if (!next) return entry?.value as B | undefined;
  cache.set(tile.data, { key, value: next.value });
  return next.value;
}

/** Start every feature's lazy loads (each starts once; `redraw` when one lands). */
export function prepareFeatures(features: readonly TileFeature[], redraw: () => void): void {
  for (const f of features) f.prepare?.(redraw);
}

/** The features' triggers, flattened for the tile layer's updateTriggers (each list behind its feature's id). */
export function featureTriggers(features: readonly TileFeature[], ctx: CloseUpContext): unknown[] {
  return features.flatMap((f) => [f.id, ...f.triggers(ctx)]);
}

/** The features' sublayers on one tile, in list order. */
export function featureLayers(features: readonly TileFeature[], tile: GroundTile, ctx: CloseUpContext): Layer[] {
  const out: Layer[] = [];
  for (const f of features) {
    if (f.wants && !f.wants(tile, ctx)) continue;
    out.push(...f.layers(tile, built(f, tile, ctx), ctx));
  }
  return out;
}

/** The ground with the smooth snow line (lib/snowLine.ts) once the tile's cells are in: without it each tile measured the snow line from
 * its own mean height, so the snow stopped in a straight line at tile edges and trees grew on glaciers. */
export function withSnowLine(ground: Ground, data: TileData): Ground {
  return data.cells ? { ...ground, snowLineAt: smoothSnowLine(ground, data.cells, meanHeight(data.heights)) } : ground;
}
