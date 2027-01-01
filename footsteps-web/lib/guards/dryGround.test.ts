// Nothing stands in the sea, a past lake or on the ice (docs/guides/common-mistakes.md). Past mistakes: groups (f00b67c), far-out
// firelight (892c0be), huts (41a4d97) and then their people (architecture review 2026-12, bug B) drawn on past lakes.
// Each thing the close-up stands on the ground is generated over one tile whose west half is under water or ice. Rivers have
// their own copy of this check (lib/riverPlacement.test.ts). A new close-up feature must be added here (tsc and the last test say so).
import type { Layer } from '@deck.gl/core';
import type { Ground } from '@/lib/close3d';
import { groundAt } from '@/lib/demTiles';
import { hearthsForView, standingHearths } from '@/lib/hearths';
import { treesForTile } from '@/lib/trees';
import { worldFrom, type WorldAt } from '@/lib/worldAt';
import Close3DLayer, { closeUpFeatures } from '@/components/footsteps/layers/Close3DLayer';
import { herdOn } from '@/components/footsteps/layers/close3d/herdFeature';
import type { CloseUpFeatureOptions } from '@/components/footsteps/layers/close3d/features';
import type { LandPatch } from '@/components/footsteps/layers/fieldShapes';
import { drapeLand } from '@/components/footsteps/layers/fieldsDrape';
import type { Animal } from '@/components/footsteps/layers/herds';
import { peopleForGroups, standingPeople } from '@/components/footsteps/layers/peopleGen';
import { sheltersForGroups } from '@/components/footsteps/layers/shelters';
import { UnitKind } from '@/components/footsteps/layers/units';

jest.mock('@mapbox/tiny-sdf', () => class {});
jest.mock('@deck.gl/mesh-layers', () => {
  const { Layer } = jest.requireActual('@deck.gl/core');
  return { SimpleMeshLayer: class extends Layer { static layerName = 'SimpleMeshLayer'; } };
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
const LAT = 30.05;
/** Water or ice lies west of this; the two groups stand well clear of it on either side. */
const SHORE = 31.05;
const [WET_LON, DRY_LON] = [31.02, 31.08];
const GROUND_M = 300;
const flat = new Float32Array(256 * 256).fill(GROUND_M);
/** The west half is a sea floor. */
const seaHeights = flat.map((h, i) => (i % 256 < 128 ? -50 : h));
const ground: Ground = { colourAt: () => [150, 130, 90], biomeAt: () => 4, tempAt: () => 18, precipAt: () => 800 };

type Scene = { world: WorldAt; heights: Float32Array };
const SCENES: Record<'lake' | 'ice' | 'sea', Scene> = {
  lake: { heights: flat, world: worldFrom({ seaLevel: 0, lake: { key: 'lake', levelAt: (lon, _lat, h) => (lon < SHORE && h < 329 ? 329 : null) } }) },
  ice: { heights: flat, world: worldFrom({ seaLevel: 0, ice: { key: 'ice', shareAt: (lon) => (lon < SHORE ? 1 : 0) } }) },
  sea: { heights: seaHeights, world: worldFrom({ seaLevel: 0 }) },
};

// Camps: their households have an open hearth as well as a dwelling.
const groups = [WET_LON, DRY_LON].map((lon) => ({ lon, lat: LAT, kind: UnitKind.Camp, people: 60, society: 65535 }));
const shelters = () => sheltersForGroups(groups, -7000, null);

/** Where the dwellings and hearths the real close-up layer draws for the tile stand. */
function drawnByTheLayer({ world, heights }: Scene, part: 'shelters' | 'hearths'): number[] {
  jest.spyOn(performance, 'now').mockReturnValue(0); // never over the build budget
  const layer = new Close3DLayer({ id: 'close3d', ground, groundKey: 'g', world, features: closeUpFeatures({ rivers: false, trees: false, shelters: shelters() }) });
  Object.assign(layer, {
    context: { viewport: { zoom: 17, latitude: LAT, longitude: SHORE, project: ([lon, lat]: number[]) => [lon * 1e5, lat * 1e5] } },
    state: { buildTick: 0, rebuildQueued: false, weatherRef: { current: null } },
  });
  const layers = layer.renderLayers()!.props.renderSubLayers({ id: 'dem', data: { heights, detail: null }, tile: { bbox, index: { x: 0, y: 0, z: 13 } } } as never) as Layer[];
  const wanted = new RegExp(part === 'hearths' ? '-hearths$' : '-shelters-');
  return layers.filter((l) => wanted.test(l.id)).flatMap((l) => (l.props.data as { position: number[] }[]).map((d) => d.position[0]));
}

const square = (lon: number): LandPatch => {
  const d = 0.001;
  return { kind: 'field', corners: [[lon - d, LAT - d], [lon + d, LAT - d], [lon + d, LAT + d], [lon - d, LAT + d]], rgb: [170, 150, 80], wash: false };
};

/** What the drawn tile says is water or ice (lib/demTiles.ts `wetAt` in the app). */
const wetIn = ({ heights, world }: Scene) => (lon: number, lat: number) => {
  const h = groundAt(heights, bbox, lon, lat);
  return h !== null && world.wet(lon, lat, h);
};

/** Everything that stands on the ground, as the longitudes it is drawn at in a scene. */
const STANDING: Record<string, (scene: Scene) => number[]> = {
  people: (scene) =>
    standingPeople({ steady: peopleForGroups(groups, -7000, 'households'), leaving: [], entering: [] }, wetIn(scene)).steady.map((p) => p.position[0]),
  smoke: (scene) => standingHearths(hearthsForView(groups, [], -7000), wetIn(scene)).map((h) => h.lon),
  dwellings: (scene) => drawnByTheLayer(scene, 'shelters'),
  hearths: (scene) => drawnByTheLayer(scene, 'hearths'),
  trees: ({ heights, world }) => treesForTile(heights, bbox, [0, 0, 13], world, ground).map((t) => t.position[0]),
  fields: ({ heights, world }) => {
    const { solid } = drapeLand(heights, bbox, 13, [square(WET_LON), square(DRY_LON)], world);
    return [...(solid?.indices ?? [])].map((i) => bbox.west + solid!.positions[i * 3]);
  },
  herds: ({ heights, world }) =>
    herdOn(heights, bbox, [WET_LON, DRY_LON].map((lon) => ({ species: 'goat', position: [lon, LAT], rgb: [0, 0, 0], heading: 0, seed: 0 }) as Animal), world).map(
      (a) => a.position[0],
    ),
};

afterEach(() => jest.restoreAllMocks());

const cases = Object.keys(STANDING).flatMap((thing) => Object.keys(SCENES).map((scene) => [thing, scene] as [string, keyof typeof SCENES]));

test.each(cases)('%s: none in the %s', (thing, scene) => {
  const drawn = STANDING[thing](SCENES[scene]);
  expect(drawn.filter((lon) => lon > SHORE).length).toBeGreaterThan(0); // it is drawn at all
  expect(drawn.filter((lon) => lon < SHORE)).toEqual([]);
});

test('every close-up feature is checked here', () => {
  // `Required`: a new option of closeUpFeatures fails the type check until it is set here.
  const everything: Required<CloseUpFeatureOptions> = {
    rivers: true, trees: true, clearings: [], land: { key: 'l', patches: [] }, shelters: shelters(), dwellingLook: undefined as never, herds: { key: 'h', animals: [] },
  };
  /** Where each feature's things are checked above; the rivers are water. */
  const COVERED: Record<string, string> = { rivers: 'is water', trees: 'trees', land: 'fields', shelters: 'dwellings', herds: 'herds' };
  expect(closeUpFeatures(everything).map((f) => f.id).filter((id) => !(id in COVERED))).toEqual([]);
});
