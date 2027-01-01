// What lies on the close-up ground stays in front of it however many layers are in view: one tile of the real Close3DLayer is rendered
// with everything on it, and each sublayer's polygon offset is worked out as the GPU gets it. (Fields vanished at the Nile with trees on.)
import type { Layer } from '@deck.gl/core';
import type { Ground } from '@/lib/close3d';
import { worldFrom } from '@/lib/worldAt';
import { decodeRivers } from '@/lib/rivers';
import Close3DLayer from './Close3DLayer';
import { landFeature } from './close3d/landFeature';
import { riverFeature } from './close3d/riverFeature';
import { shelterFeature } from './close3d/shelterFeature';
import { treeFeature } from './close3d/treeFeature';
import type { TileFeature } from './close3d/tileFeature';
import * as treeModule from './TreeLayer';
import type { AreaPatch } from './fieldShapes';
import type { Shelter } from './shelters';

// ES-only, pulled in by deck.gl's text layer; no text is drawn here.
jest.mock('@mapbox/tiny-sdf', () => class {});
// The tile and mesh layer packages do not load under Jest. Only `renderSubLayers` is wanted from the tile layer; the mesh layer stands
// in as a plain deck.gl layer, with deck.gl's own default offset.
jest.mock('@deck.gl/mesh-layers', () => {
  const { Layer } = jest.requireActual('@deck.gl/core');
  return {
    SimpleMeshLayer: class extends Layer {
      static layerName = 'SimpleMeshLayer';
    },
  };
});
jest.mock('@deck.gl/geo-layers', () => ({
  TileLayer: class {
    props: object;
    constructor(...props: object[]) {
      this.props = Object.assign({}, ...props);
    }
  },
  _Tileset2D: class {},
}));

const bbox = { west: 31.0, east: 31.1, south: 30.0, north: 30.1 };
const ground: Ground = { colourAt: () => [150, 130, 90], biomeAt: () => 21, tempAt: () => 22, precipAt: () => 25 };
const patch = (lon: number, lat: number, kind: AreaPatch['kind'], wash = false): AreaPatch => ({
  kind, wash, rgb: [90, 140, 60], corners: [[lon, lat], [lon + 0.005, lat], [lon + 0.005, lat + 0.005], [lon, lat + 0.005]],
});
const shelter = {
  position: [31.04, 30.04], hearth: [31.0401, 30.04], shape: 'dome', rgb: [200, 180, 120], size: [4, 4, 2], yaw: 0, spec: { material: 'thatch' },
} as unknown as Shelter;

/** The sublayers of one flat dry tile at street zoom, with trees, fields, a grazed wash, a dwelling with a hearth and a river. */
function tileSublayers(): Layer[] {
  jest.spyOn(performance, 'now').mockReturnValue(0); // never over the build budget
  const rivers = decodeRivers({ version: 1, scale: 10000, rivers: [[1, 310500, 299000, 0, 1000, 0, 1000, 0, 1000]] });
  const layer = new Close3DLayer({
    id: 'close3d', ground, groundKey: 'g', world: worldFrom({ seaLevel: 0 }),
    // closeUpFeatures' list and order, with the lazily loaded parts handed in.
    features: [
      riverFeature(rivers),
      treeFeature([], treeModule),
      landFeature({ key: 'l', patches: [patch(31.05, 30.05, 'field'), patch(31.02, 30.02, 'grazed', true)] }),
      shelterFeature([shelter]),
    ] as TileFeature[],
  });
  Object.assign(layer, {
    context: { viewport: { zoom: 17, latitude: 30.05, longitude: 31.05, project: ([lon, lat]: number[]) => [lon * 1e5, lat * 1e5] } },
    state: { buildTick: 0, rebuildQueued: false, weatherRef: { current: null } },
  });
  const tiles = layer.renderLayers()!;
  return tiles.props.renderSubLayers({
    id: 'dem', data: { heights: new Float32Array(256 * 256).fill(20), detail: null }, tile: { bbox, index: { x: 0, y: 0, z: 13 } },
  } as never) as Layer[];
}

/** [factor, units] the GPU is given. A layer's own `parameters.depthBias` replaces deck.gl's offset (luma.gl: gl.polygonOffset). */
function polygonOffset(layer: Layer, layerIndex: number): number[] {
  const p = (layer.props.parameters ?? {}) as { depthBias?: number; depthBiasSlopeScale?: number };
  return p.depthBias !== undefined ? [p.depthBias, p.depthBiasSlopeScale ?? 0] : layer.props.getPolygonOffset!({ layerIndex });
}

afterEach(() => jest.restoreAllMocks());

test('everything on the ground is pulled in front of every ground tile, wherever both are in the layer list', () => {
  const layers = tileSublayers();
  for (const part of ['rivers', 'tree-shadows', 'trees', 'land-paint', 'land', 'shelter-shadows', 'shelters-dome|thatch', 'hearths'])
    expect(layers.filter((l) => l.id.endsWith(`-${part}`))).toHaveLength(1);
  const [groundLayer, ...onIt] = layers;
  expect(groundLayer.id).toMatch(/-ground$/);
  // A view holds around a hundred sublayers: this one right after the first ground, another tile's ground last.
  const [, lastGround] = polygonOffset(groundLayer, 200);
  for (const layer of onIt) {
    const [, units] = polygonOffset(layer, 1);
    expect({ id: layer.id, inFront: units < lastGround }).toEqual({ id: layer.id, inFront: true });
  }
});
