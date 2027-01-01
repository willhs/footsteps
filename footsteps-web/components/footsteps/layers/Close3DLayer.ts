// Close-up 3D landscape (default when zoomed in; ?close3d=0 turns it off): one ground mesh per Terrarium elevation tile,
// coloured from the year's data (lib/close3d.ts) and shaped by the year's world (lib/worldAt.ts: sea, past water and ice), drawn under a
// tilted camera. Everything that stands or lies on a tile (rivers, trees, fields, dwellings) is a feature plugged in from outside
// (layers/close3d/tileFeature.ts; the list and its draw order: layers/close3d/features.ts): this layer loads the tiles, meshes the ground
// under a per-frame budget, makes the one context the features share, and loops over them.
import { CompositeLayer, type LayerExtension, type UpdateParameters } from '@deck.gl/core';
import { TileLayer, _Tileset2D as Tileset2D } from '@deck.gl/geo-layers';
import { SimpleMeshLayer } from '@deck.gl/mesh-layers';
import { weatherFor } from '@/lib/weather';
import type { WeatherRef } from './groundDetail';
import type { SceneLight } from '@/lib/sky';
import { loadDetailManifest, loadDetailPixels } from '@/lib/terrainDetail';
import { coarsenFar, type TileIndex } from '@/lib/demLod';
import { cellHeightsFor } from '@/lib/snowLine';
import { CLOSE_UP_FROM_ZOOM } from '@/lib/closeUp';
import { DEM_MAX_REQUESTS, DEM_TILE_URLS, demTile, fetchGroundHeights, rememberGround } from '@/lib/demTiles';
import { EXAGGERATION, MESH_STEP, buildTerrainMesh, metersPerPixel, type Bbox, type Ground } from '@/lib/close3d';
import type { WorldAt } from '@/lib/worldAt';
import { FLAT_MATERIAL, groundShading, peopleFade } from './close3d/look';
import {
  BUDGET,
  featureLayers,
  featureTriggers,
  prepareFeatures,
  withSnowLine,
  type CloseUpContext,
  type GroundMesh,
  type GroundTile,
  type TileData,
  type TileFeature,
} from './close3d/tileFeature';
import { THE_GROUND } from './stacking';

// The lazy module's other exports (hooks/useCloseUp.ts loads this file on first use): the feature list and the sky's tint for the backdrop.
export { closeUpFeatures } from './close3d/features';
export { SKY_BACKDROP } from './close3d/look';

type Props = {
  /** The year's ground; null until the era images and habitat lookup are in. Elevation tiles stream meanwhile, so the
   * ground is drawn as soon as both are there instead of the requests waiting for the year's data. */
  ground: Ground | null;
  /** Changes when `ground` describes a different year. */
  groundKey: string;
  /** Colour pyramid on (`?terrain_tiles=1`, lib/terrainDetail.ts): each ground tile takes its colour detail from the pyramid tile
   * over it. Fixed for the page load (it comes from the URL), so tiles never need fetching again when its manifest arrives. */
  colourTiles?: boolean;
  /** The year's sea, past water and ice (lib/worldAt.ts): where the ground is water or ice, for the mesh and everything standing on it.
   * Its `key` rebuilds the tiles. */
  world: WorldAt;
  /** Paint the biome on the ground in the shader (`?ground=`; layers/groundDetail.ts). */
  detail?: boolean;
  /** Draw the imagined weather (`?weather=`; lib/weather.ts): cloud shadows and gusts in the ground shader, with or without `detail`. */
  weather?: boolean;
  /** `?sky=` (lib/sky.ts): the sun clock's light. The ground is built unshaded and lit, hazed and its water drawn in the shader
   * (layers/skyLight.ts); null or absent keeps the baked hillshade. */
  light?: SceneLight | null;
  /** With `light`: drawn metres the camera is lifted by (hooks/useGroundLift.ts), about the ground's height in view. Tells the tile
   * selection the ground stands that high, so it does not pick tiles as if the ground were at sea level and leave the foreground empty. */
  groundTop?: number;
  /** What stands or lies on each tile, in draw order (layers/close3d/features.ts `closeUpFeatures`). */
  features?: readonly TileFeature[];
  /** What the page takes the tiles in view for: covering it, or not (lib/closeUpSteps.ts). */
  covered?: boolean;
  /** Called when that is wrong: true once every tile in view is loaded and meshed, so nothing of the flat map under them shows any more;
   * false once they have all been answered and one failed, so the flat map shows through the hole. */
  onCover?: (covered: boolean) => void;
};

const built = new WeakMap<TileData, GroundMesh>();
/** A sea lower than this (m, against today's) moves the drawn ground enough to need other tiles at the screen's edge. */
const LOW_SEA_M = -5;
const NO_FEATURES: readonly TileFeature[] = [];

/** Latitude of the north edge of tile row `y` of `n`. */
const tileLat = (y: number, n: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;

/** deck.gl's tile selection with the far tiles of a tilted view merged into coarser parents (lib/demLod.ts): a far tile is
 * drawn small, so its parent still has as many vertices per screen pixel as a tile at the screen centre. */
class DemTileset extends Tileset2D {
  getTileIndices(opts: Parameters<Tileset2D['getTileIndices']>[0]): TileIndex[] {
    const indices = super.getTileIndices(opts) as TileIndex[];
    const viewport = opts.viewport as unknown as { pitch?: number; zoom: number; project: (p: number[]) => number[] };
    if (!viewport.pitch || indices.length < 4) return indices;
    const zMax = Math.max(...indices.map((t) => t.z));
    // A tile at the screen centre is 512 · 2^(zoom − z) px wide (deck.gl's 512 px world).
    const maxPx = 512 * 2 ** (viewport.zoom - zMax);
    const widthPx = (t: TileIndex) => {
      const n = 2 ** t.z;
      const [w, e] = [(t.x / n) * 360 - 180, ((t.x + 1) / n) * 360 - 180];
      const [north, south] = [tileLat(t.y, n), tileLat(t.y + 1, n)];
      const [a, b, c, d] = [[w, north], [e, north], [w, south], [e, south]].map(([lon, lat]) => viewport.project([lon, lat, 0]));
      if (![a, b, c, d].every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]))) return Infinity;
      return Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(d[0] - c[0], d[1] - c[1]));
    };
    return coarsenFar(indices, widthPx, maxPx, 2, opts.minZoom ?? 0);
  }
}

export default class Close3DLayer extends CompositeLayer<Props> {
  static layerName = 'Close3DLayer';

  /** `ctx`: the last render's, for tiles meshed as they load (meshedFirst). `inView`: the tiles of the last view all of whose tiles were
   * answered. `gone`: the layer was taken off the map; deck.gl keeps this one state object for all the layer's instances, and tells in no
   * other way (it never clears `internalState`). Whatever comes back later (a frame, a load) asks it first. */
  declare state: {
    buildTick: number;
    rebuildQueued: boolean;
    coverQueued: boolean;
    weatherRef: WeatherRef;
    ctx: CloseUpContext | null;
    inView: readonly { content: TileData | null }[] | null;
    gone: boolean;
  };

  initializeState() {
    this.state = { buildTick: 0, rebuildQueued: false, coverQueued: false, weatherRef: { current: null }, ctx: null, inView: null, gone: false };
  }

  finalizeState(context: Parameters<CompositeLayer<Props>['finalizeState']>[0]) {
    Object.assign(this.state, { gone: true, inView: null, ctx: null });
    super.finalizeState(context);
  }

  shouldUpdateState({ changeFlags }: UpdateParameters<this>) {
    return Boolean(changeFlags.somethingChanged || changeFlags.viewportChanged);
  }

  /** Some tile or feature went unbuilt this frame (over the build budget), or a feature's lazy load landed: render the tiles again next
   * frame. */
  queueRebuild() {
    if (this.state.rebuildQueued || this.state.gone) return;
    this.state.rebuildQueued = true;
    requestAnimationFrame(() => {
      if (this.state.gone) return;
      this.setState({ buildTick: this.state.buildTick + 1, rebuildQueued: false });
    });
  }

  /** Screen pixels a 20 m tree spans at the tile's point nearest the camera (its corners and centre, on the mean ground). */
  treePixels(bbox: Bbox, heights: Float32Array): number {
    const viewport = this.context.viewport;
    const lat = (bbox.north + bbox.south) / 2;
    const step = 20 / (111320 * Math.cos((lat * Math.PI) / 180));
    const h = heights[128 * 256 + 128] * EXAGGERATION;
    let best = 0;
    for (const lon of [bbox.west, (bbox.west + bbox.east) / 2, bbox.east])
      for (const y of [bbox.south, lat, bbox.north]) {
        const [ax, ay] = viewport.project([lon, y, h]);
        const [bx, by] = viewport.project([lon + step, y, h]);
        best = Math.max(best, Math.hypot(bx - ax, by - ay));
      }
    return best;
  }

  /** Looks, next frame, at whether the tiles in view cover it, and tells the page if it has that wrong. Asked at each render and each time a
   * view's tiles are all answered, never in a loop: a tile still to be meshed brings another render (queueRebuild). */
  queueCoverCheck() {
    const { state } = this;
    if (state.coverQueued || state.gone || !state.inView) return;
    state.coverQueued = true;
    requestAnimationFrame(() => {
      state.coverQueued = false;
      if (state.gone || !state.inView) return;
      const failed = state.inView.some(({ content }) => !content);
      if (!failed && !state.inView.every(({ content }) => built.has(content!))) return; // some still wait for their mesh
      // The newest instance's props: what the page thinks may have changed since this was asked for.
      const { covered = false, onCover } = this.getCurrentLayer()!.props as Props;
      if (covered === failed) onCover?.(!failed);
    });
  }

  /** The tile's ground mesh for the context's key, built under the frame budget. Over the budget the tile keeps its last mesh until its turn
   * comes: scrubbing recolours the ground about 20 times per terrain step, and tiles waiting for the budget used to drop out, so the map was
   * seen redrawing tile by tile from left to right (Will, 2026-12-12). A tile with no mesh yet (first load) still waits (null). */
  groundMesh(data: TileData, bbox: Bbox, ctx: CloseUpContext): GroundMesh | null {
    const mesh = this.buildGround(data, bbox, ctx);
    if (mesh) return mesh;
    this.queueRebuild();
    return built.get(data) ?? null;
  }

  /** A loading tile is handed over with its mesh made, so the coarser tile stays on screen until then. Handed over with only its heights it hid
   * that tile and, waiting for the budget, left a frame or two of flat map: a dark flicker at each change of tile zoom (2026-12-25). */
  async meshedFirst(data: TileData, bbox: Bbox, signal?: AbortSignal): Promise<void> {
    const { state } = this;
    // No context: the year's ground is not in, and there is nothing on screen to keep.
    while (!signal?.aborted && state.ctx && !this.buildGround(data, bbox, state.ctx)) await new Promise((next) => requestAnimationFrame(next));
  }

  /** The tile's mesh for the context's key, or null when the frame's build budget is spent. */
  buildGround(data: TileData, bbox: Bbox, ctx: CloseUpContext): GroundMesh | null {
    const b = built.get(data);
    if (b && b.key === ctx.groundKey) return b;
    const t0 = performance.now();
    if (!ctx.budget.left(t0)) return null;
    const { ground, detail, weather, light } = ctx;
    // The colour pyramid's tile over this ground tile, when tiles are on (lib/terrainDetail.ts).
    const detailed = data.detail && ground.withDetail ? ground.withDetail(data.detail) : ground;
    const tileGround = withSnowLine(detailed, data);
    const mesh = buildTerrainMesh(data.heights, bbox, ctx.world, tileGround, { step: MESH_STEP, cover: detail || weather, lit: light !== null, paints: detail });
    const next = {
      key: ctx.groundKey,
      mesh,
      meshProp: {
        attributes: {
          positions: { value: mesh.positions, size: 3 },
          normals: { value: mesh.normals, size: 3 },
          colors: { value: mesh.colors, size: 3 },
          // [dryCold, layer] per vertex for the GroundDetail shader (biome detail and wind); the layer marks open water for SkyLight
          // (lib/groundCover.ts).
          ...(mesh.texCoords ? { texCoords: { value: mesh.texCoords, size: 2 } } : {}),
        },
        indices: { value: mesh.indices, size: 1 },
      },
    };
    built.set(data, next);
    ctx.budget.spend(t0);
    return next;
  }

  renderLayers() {
    const viewport = this.context.viewport as unknown as CloseUpContext['viewport'] & { zoom: number };
    const { zoom, latitude } = viewport;
    if (zoom < CLOSE_UP_FROM_ZOOM) return null;
    const { ground: bare, groundKey, world, detail = false, weather = false, colourTiles = false, light = null, groundTop = 0, features = NO_FEATURES } = this.props;
    const lit = light !== null;
    /** The drawn height of a sea well below today's, else 0. */
    const seaSurface = world.seaLevel < LOW_SEA_M ? world.seaLevel * EXAGGERATION : 0;
    const redraw = () => this.queueRebuild();
    prepareFeatures(features, redraw);
    this.queueCoverCheck();
    // The one place the ice sheet reaches the biome (colour, shader cover, plants); the meshes and what stands on them ask `world` directly.
    const ground = bare && world.dress(bare);
    // The weather is the place at the screen centre's, set on every view change: the ground tiles read it each frame without being rebuilt.
    const { weatherRef } = this.state;
    weatherRef.current = weather && ground ? weatherFor(ground.precipAt(viewport.longitude, latitude), latitude) : null;
    const ctx: CloseUpContext | null = ground && {
      world,
      ground,
      groundKey: `${groundKey}|${world.key}|${detail ? 'g' : ''}${weather ? 'w' : ''}${lit ? 'l' : ''}`,
      light,
      detail,
      weather,
      weatherRef,
      zoom,
      mpp: metersPerPixel(zoom, latitude),
      viewport,
      inherited: (this.props.extensions ?? []) as LayerExtension[],
      subLayerProps: (id) => this.getSubLayerProps({ id }),
      peopleFade: peopleFade(zoom),
      budget: BUDGET,
      redraw,
    };
    this.state.ctx = ctx;
    return new TileLayer<TileData>(this.getSubLayerProps({ id: 'dem' }), {
      data: DEM_TILE_URLS,
      TilesetClass: DemTileset,
      tileSize: 256,
      // One zoom coarser than the screen would pick, meshed at MESH_STEP: the same vertex spacing with a quarter of the tiles.
      zoomOffset: -1,
      minZoom: 6,
      maxZoom: 13,
      maxCacheSize: 120,
      maxRequests: DEM_MAX_REQUESTS,
      debounceTime: 100,
      refinementStrategy: 'best-available',
      // Lit (`?sky=1`): the ground may stand far above sea level under a lifted camera, or an Ice Age sea far below it; select tiles for that
      // height range (without the low end a strip along the screen's edge had no tile).
      ...(lit && (groundTop > 0 || seaSurface < 0) ? { zRange: [seaSurface, groundTop * 1.2] as [number, number] } : {}),
      getTileData: async ({ url, signal, index: { x, y, z }, bbox }) => {
        const colour = colourTiles ? loadDetailManifest().then((m) => loadDetailPixels(m, z, x, y)).catch(() => null) : null;
        const cells = 'west' in bbox ? cellHeightsFor(bbox as Bbox, demTile).catch(() => undefined) : undefined;
        const [heights, tile, cellsOf] = await Promise.all([fetchGroundHeights(url!, { z, x, y }, signal), colour, cells]);
        const data: TileData = { heights, detail: tile, cells: cellsOf };
        if ('west' in bbox) {
          await this.meshedFirst(data, bbox as Bbox, signal);
          rememberGround(`${z}/${x}/${y}`, bbox as Bbox, heights);
        }
        return data;
      },
      onViewportLoad: (tiles) => {
        this.state.inView = tiles;
        this.queueCoverCheck();
      },
      // The ground's key, the zoom (fades), the build tick, the light, and every feature's own triggers.
      updateTriggers: {
        renderSubLayers: [ctx?.groundKey ?? '', Math.round(zoom * 4), this.state.buildTick, light?.key, ...(ctx ? featureTriggers(features, ctx) : [])],
      },
      renderSubLayers: (props) => {
        const data = props.data as TileData | null;
        if (!data || !ctx || !('west' in props.tile.bbox)) return null;
        const bbox = props.tile.bbox as Bbox;
        const ground3d = this.groundMesh(data, bbox, ctx);
        if (!ground3d) return null;
        let px20: number | null = null;
        const tile: GroundTile = {
          id: props.id,
          data,
          bbox,
          index: props.tile.index,
          ground: ground3d,
          px20: () => (px20 ??= this.treePixels(bbox, data.heights)),
        };
        return [
          new SimpleMeshLayer<{ p: [number, number, number] }>({
            ...this.getSubLayerProps({ id: `${props.id}-ground` }),
            id: `${props.id}-ground`,
            data: [{ p: [bbox.west, bbox.south, 0] }],
            getPosition: (d) => d.p,
            getColor: [255, 255, 255],
            _instanced: false,
            mesh: ground3d.meshProp as never,
            ...groundShading(ctx),
            // Colours carry a baked hillshade (lib/close3d.ts), or none when SkyLight lights them: light them flat.
            material: FLAT_MATERIAL,
            pickable: false,
            ...THE_GROUND,
          }),
          ...featureLayers(features, tile, ctx),
        ];
      },
    });
  }
}
