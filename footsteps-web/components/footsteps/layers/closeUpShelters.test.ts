// A dwelling and its hearth stand on the close-up ground only where the year's world (lib/worldAt.ts) says land: not in the sea, not in past
// water (a Lake Mega-Chad highstand) and not on the ice sheet. Before the world was one module, they were kept out of the sea alone, and huts
// stood in the modelled lakes and on the ice. One tile of the real Close3DLayer is rendered, as in closeUpDepth.test.ts.
import type { Layer } from '@deck.gl/core';
import type { Ground } from '@/lib/close3d';
import { worldFrom, type WorldAt } from '@/lib/worldAt';
import Close3DLayer, { closeUpFeatures } from './Close3DLayer';
import type { Shelter } from './shelters';

jest.mock('@mapbox/tiny-sdf', () => class {});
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
const GROUND_M = 300;
const ground: Ground = { colourAt: () => [150, 130, 90], biomeAt: () => 13, tempAt: () => 26, precipAt: () => 300 };
/** A highstand lake (329 m, only below its plane) over the west of the tile, as lib/pastWater.ts lakePlaneFor gives Mega-Chad's. */
const lake = { key: 'mega-chad', levelAt: (lon: number, _lat: number, h: number) => (lon < 31.03 && h < 329 ? 329 : null) };
/** The ice sheet over the east of the tile. */
const ice = { key: 'ice22500', shareAt: (lon: number) => (lon > 31.07 ? 1 : 0) };
const shelterAt = (lon: number) => ({
  position: [lon, 30.05], hearth: [lon + 0.0001, 30.05], shape: 'dome', rgb: [200, 180, 120], size: [4, 4, 2], yaw: 0, spec: { material: 'thatch' },
}) as unknown as Shelter;
const IN_LAKE = 31.01;
const ON_LAND = 31.05;
const ON_ICE = 31.09;

/** The shelter and hearth sublayers of one tile at street zoom, ground at GROUND_M (above the sea, below the lake's plane). */
function standing(world: WorldAt): { shelters: number[]; hearths: number[] } {
  jest.spyOn(performance, 'now').mockReturnValue(0); // never over the build budget
  const layer = new Close3DLayer({
    id: 'close3d', ground, groundKey: 'g', world, features: closeUpFeatures({ rivers: false, trees: false, shelters: [shelterAt(IN_LAKE), shelterAt(ON_LAND), shelterAt(ON_ICE)] }),
  });
  Object.assign(layer, {
    context: { viewport: { zoom: 17, latitude: 30.05, longitude: 31.05, project: ([lon, lat]: number[]) => [lon * 1e5, lat * 1e5] } },
    state: { buildTick: 0, rebuildQueued: false, weatherRef: { current: null } },
  });
  const tiles = layer.renderLayers()!;
  const layers = tiles.props.renderSubLayers({
    id: 'dem', data: { heights: new Float32Array(256 * 256).fill(GROUND_M), detail: null }, tile: { bbox, index: { x: 0, y: 0, z: 13 } },
  } as never) as Layer[];
  const lons = (part: string) =>
    layers.filter((l) => l.id.endsWith(`-${part}`)).flatMap((l) => (l.props.data as { position: number[] }[]).map((d) => d.position[0]));
  return { shelters: lons('shelters-dome|thatch'), hearths: lons('hearths') };
}

afterEach(() => jest.restoreAllMocks());

test('a shelter and its hearth in a past lake or on the ice are not drawn standing there', () => {
  const { shelters, hearths } = standing(worldFrom({ seaLevel: 0, lake, ice }));
  expect(shelters).toEqual([ON_LAND]);
  expect(hearths).toEqual([ON_LAND + 0.0001]);
});

test('without past water or ice all three stand, and in the sea none does', () => {
  expect(standing(worldFrom({ seaLevel: 0 })).shelters).toEqual([IN_LAKE, ON_LAND, ON_ICE]);
  expect(standing(worldFrom({ seaLevel: GROUND_M })).shelters).toEqual([]);
});

test('the close-up draws its features in one order: rivers, trees, fields, dwellings, then herds; those switched off are left out', () => {
  const all = closeUpFeatures({ rivers: true, trees: true, land: { key: 'l', patches: [] }, shelters: [shelterAt(ON_LAND)], herds: { key: 'h', animals: [] } });
  expect(all.map((f) => f.id)).toEqual(['rivers', 'trees', 'land', 'shelters', 'herds']);
  expect(closeUpFeatures({ rivers: false, trees: true, shelters: [] }).map((f) => f.id)).toEqual(['trees']);
});
