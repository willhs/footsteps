// The close-up's feature loop (tileFeature.ts): features draw in list order, only where they want to, and their per-tile builds are cached
// under each feature's own key.
import type { Layer } from '@deck.gl/core';
import { worldFrom } from '@/lib/worldAt';
import { BuildBudget, featureLayers, featureTriggers, prepareFeatures, type CloseUpContext, type GroundTile, type TileFeature } from './tileFeature';

const ctxOf = (groundKey = 'g1'): CloseUpContext => ({
  world: worldFrom({ seaLevel: 0 }),
  ground: { colourAt: () => [0, 0, 0], biomeAt: () => 4, tempAt: () => 10, precipAt: () => 500 },
  groundKey,
  light: null,
  detail: false,
  weather: false,
  weatherRef: { current: null },
  zoom: 15,
  mpp: 2,
  viewport: { project: (p) => p, longitude: 0, latitude: 0 },
  inherited: [],
  subLayerProps: (id) => ({ id }),
  peopleFade: 1,
  budget: new BuildBudget(),
  redraw: () => {},
});
const tileOf = (id = 't'): GroundTile => ({
  id,
  data: { heights: new Float32Array(4), detail: null },
  bbox: { west: 0, south: 0, east: 1, north: 1 },
  index: { x: 0, y: 0, z: 10 },
  ground: { key: 'g1', mesh: {} as never, meshProp: {} },
  px20: () => 3,
});
/** A stand-in sublayer: its id says which feature drew it on which tile, with what it built. */
const fake = (id: string) => ({ id }) as unknown as Layer;

/** A feature that counts its builds and draws one layer named after what it built. */
function counting(id: string, opts: { key?: (ctx: CloseUpContext) => string; wants?: boolean; later?: () => boolean } = {}) {
  let builds = 0;
  const f: TileFeature<string> = {
    id,
    triggers: (ctx) => [ctx.groundKey],
    wants: () => opts.wants ?? true,
    buildKey: opts.key && ((_t, ctx) => opts.key!(ctx)),
    build: (_tile, ctx) => (opts.later?.() ? undefined : { value: `${id}#${++builds}@${ctx.groundKey}` }),
    layers: (tile, built) => [fake(`${tile.id}-${id}:${built}`)],
  };
  return { f, builds: () => builds };
}

test('features draw in list order, and one that does not want the tile draws nothing there', () => {
  const a = counting('a');
  const b = counting('b', { wants: false });
  const c = counting('c');
  const ids = featureLayers([a.f, b.f, c.f] as TileFeature[], tileOf(), ctxOf()).map((l) => l.id);
  expect(ids).toEqual(['t-a:a#1@g1', 't-c:c#1@g1']);
  expect(b.builds()).toBe(0);
});

test('a build is cached per tile under its key, and redone only when the key changes', () => {
  const a = counting('cached');
  const tile = tileOf();
  const other = tileOf('u');
  featureLayers([a.f as TileFeature], tile, ctxOf('g1'));
  featureLayers([a.f as TileFeature], tile, ctxOf('g1'));
  expect(a.builds()).toBe(1);
  featureLayers([a.f as TileFeature], other, ctxOf('g1'));
  expect(a.builds()).toBe(2); // another tile builds its own
  const [layer] = featureLayers([a.f as TileFeature], tile, ctxOf('g2'));
  expect(a.builds()).toBe(3);
  expect(layer.id).toBe('t-cached:cached#3@g2');
});

test('a feature keys its build by its own key, not the ground key', () => {
  let land = 'L1';
  const a = counting('own-key', { key: () => land });
  const tile = tileOf();
  featureLayers([a.f as TileFeature], tile, ctxOf('g1'));
  featureLayers([a.f as TileFeature], tile, ctxOf('g2'));
  expect(a.builds()).toBe(1);
  land = 'L2';
  featureLayers([a.f as TileFeature], tile, ctxOf('g2'));
  expect(a.builds()).toBe(2);
});

test('a build put off (over the budget) keeps drawing the last one, and is tried again next time', () => {
  let later = false;
  const a = counting('later', { later: () => later });
  const tile = tileOf();
  featureLayers([a.f as TileFeature], tile, ctxOf('g1'));
  later = true;
  expect(featureLayers([a.f as TileFeature], tile, ctxOf('g2'))[0].id).toBe('t-later:later#1@g1');
  later = false;
  expect(featureLayers([a.f as TileFeature], tile, ctxOf('g2'))[0].id).toBe('t-later:later#2@g2');
});

test('the triggers carry each feature id with its own triggers; prepare runs for every feature', () => {
  const prepared: string[] = [];
  const a: TileFeature = { id: 'a', prepare: () => prepared.push('a'), triggers: () => [1, 'x'], layers: () => [] };
  const b: TileFeature = { id: 'b', triggers: () => [], layers: () => [] };
  prepareFeatures([a, b], () => {});
  expect(prepared).toEqual(['a']);
  expect(featureTriggers([a, b], ctxOf())).toEqual(['a', 1, 'x', 'b']);
});

test('the build budget opens a new window each frame and closes once spent', () => {
  const budget = new BuildBudget();
  const now = jest.spyOn(performance, 'now');
  expect(budget.left(1000)).toBe(true);
  now.mockReturnValue(1009);
  budget.spend(1000); // 9 ms
  expect(budget.left(1010)).toBe(false);
  expect(budget.left(1020)).toBe(true); // the next window
  now.mockRestore();
});
