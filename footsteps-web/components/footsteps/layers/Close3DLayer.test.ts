// What the 3D ground tells the page about the tiles in view, and that nothing of it runs on once it is off the map: the real layer, with
// deck.gl's tile layer stood in for by the props it is given.
import type { Ground } from '@/lib/close3d';
import { worldFrom } from '@/lib/worldAt';
import Close3DLayer from './Close3DLayer';
import { BUDGET } from './close3d/tileFeature';

jest.mock('@mapbox/tiny-sdf', () => class {}); // ES-only, pulled in by deck.gl's text layer; no text is drawn here
// Neither package loads under Jest.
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

type Tile = { content: { heights: Float32Array; detail: null } | null };
type TileProps = {
  onViewportLoad: (tiles: Tile[]) => void;
  renderSubLayers: (props: object) => unknown;
};
const GROUND: Ground = { colourAt: () => [150, 130, 90], biomeAt: () => 21, tempAt: () => 22, precipAt: () => 25 };
const bbox = { west: 31, east: 31.1, south: 30, north: 30.1 };
const tile = (): Tile => ({ content: { heights: new Float32Array(256 * 256).fill(50), detail: null } });
const failed = (): Tile => ({ content: null });

/** The animation frames asked for and not yet run. */
let frames: (() => void)[] = [];
const frame = () => frames.splice(0).forEach((run) => run());

beforeEach(() => {
  frames = [];
  jest.spyOn(window, 'requestAnimationFrame').mockImplementation((run) => frames.push(() => run(0)));
  jest.spyOn(BUDGET, 'left').mockReturnValue(true);
});
afterEach(() => jest.restoreAllMocks());

/** The layer on a map: `render` is a render of the page with what it believes, as deck.gl passes it on. */
function onMap(ground: Ground | null = GROUND) {
  const told: boolean[] = [];
  const make = (covered: boolean, year: Ground | null) =>
    new Close3DLayer({ id: 'close3d', ground: year, groundKey: 'g', world: worldFrom({ seaLevel: 0 }), covered, onCover: (c: boolean) => told.push(c) });
  let layer = make(false, ground);
  const context = {
    viewport: { zoom: 9, longitude: 31, latitude: 30, project: (p: number[]) => p },
    resourceManager: { unsubscribe: () => {} },
  };
  const internal = { layer, uniformTransitions: { clear: () => {} }, finalize: () => {}, getAttributeManager: () => null };
  const mount = (next: Close3DLayer, state?: object) => {
    Object.assign(next, { context, internalState: internal });
    internal.layer = next;
    if (state) Object.assign(next, { state });
    else next.initializeState();
    // The layer's own part of the redraw is all these tests need; deck.gl's bookkeeping is not here.
    next.setState = (part: object) => void Object.assign(next.state, part);
  };
  mount(layer);
  let tiles = (layer.renderLayers() as unknown as { props: TileProps }).props;
  return {
    told,
    render(covered: boolean, year: Ground | null = ground) {
      const next = make(covered, year);
      mount(next, layer.state);
      layer = next;
      tiles = (layer.renderLayers() as unknown as { props: TileProps }).props;
    },
    /** deck.gl has an answer for every tile in view. */
    answered: (view: Tile[]) => tiles.onViewportLoad(view),
    /** deck.gl draws a tile, which makes its mesh. */
    draw: (t: Tile) => tiles.renderSubLayers({ id: 't', data: t.content, tile: { bbox, index: { x: 0, y: 0, z: 9 } } }),
    leave: () => layer.finalizeState(context as never),
  };
}

test('the view is covered once every tile in it is meshed, and that is said once', () => {
  const map = onMap();
  const [a, b] = [tile(), tile()];
  map.draw(a);
  map.answered([a, b]);
  frame();
  expect(map.told).toEqual([]); // b has no mesh yet
  map.render(false);
  map.draw(b);
  frame();
  expect(map.told).toEqual([true]);
  map.render(true); // the page took it in
  frame();
  expect(map.told).toEqual([true]);
});

test('a view with a failed tile is never covered; losing one later takes it back', () => {
  const map = onMap();
  const good = tile();
  map.draw(good);
  map.answered([good, failed()]);
  frame();
  map.render(false);
  frame();
  expect(map.told).toEqual([]);
  map.answered([good]);
  frame();
  map.render(true);
  map.answered([good, failed()]);
  frame();
  expect(map.told).toEqual([true, false]);
});

test('waiting for the year\'s ground asks for no frame after frame, and covers the view once it is in', () => {
  const map = onMap(null);
  const t = tile();
  map.answered([t]);
  frame();
  expect(frames).toHaveLength(0);
  map.render(false, GROUND);
  map.draw(t);
  frame();
  expect(map.told).toEqual([true]);
});

test('left half way, nothing runs on and nothing is said', () => {
  const map = onMap(null);
  const t = tile();
  map.answered([t]);
  map.leave();
  for (let i = 0; i < 3; i++) frame();
  expect(frames).toHaveLength(0);
  map.answered([t]); // an answer that was already on its way
  expect(frames).toHaveLength(0);
  expect(map.told).toEqual([]);
});

test('out and in again before deck.gl looks: the same layer tells the new visit too', () => {
  const map = onMap();
  const t = tile();
  map.draw(t);
  map.answered([t]);
  frame();
  map.render(true);
  map.render(false); // the page started again from flat; the layer was matched by its id
  frame();
  expect(map.told).toEqual([true, true]);
});
