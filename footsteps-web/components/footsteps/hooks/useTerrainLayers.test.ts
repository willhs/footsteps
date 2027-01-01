// The flat Earth's layers: which exist, in what order, with which ids and depth, and what stays on screen while the next picture loads.
import { act, renderHook } from '@testing-library/react';
import type { Layer } from '@deck.gl/core';
import useTerrainLayers from './useTerrainLayers';
import { linearOpacity } from '@/lib/linearOpacity';
import type { FlatMapLook } from '@/lib/closeUpSteps';

jest.mock('@mapbox/tiny-sdf', () => class {}); // ES-only, pulled in by deck.gl's text layer; no text is drawn here
jest.mock('@deck.gl/geo-layers', () => ({ TileLayer: class {} })); // does not load under Jest; the relief's tiles are not drawn here

const fetchMock = jest.fn();
/** The addresses asked for. */
const asked = () => fetchMock.mock.calls.map(([url]) => String(url));
const ok = () => ({ ok: true, status: 200, blob: async () => new Blob() });

beforeAll(() => {
  window.history.replaceState(null, '', '/?terrain_tiles=0'); // the colour pyramid is its own layer, with its own tests
  global.fetch = fetchMock;
  global.ImageData = class {
    constructor(public data: Uint8ClampedArray, public width: number, public height: number) {}
  } as unknown as typeof ImageData;
  global.createImageBitmap = jest.fn(async (from: { width?: number }) => ({ width: from.width ?? 1, height: 1, close() {} })) as never;
});
beforeEach(() => fetchMock.mockReset().mockImplementation(async () => ok()));

// No ice pixels are decoded here: a 1 x 1 mask per patch.
jest.mock('../../../lib/dataImage', () => ({
  readDataImage: async (url: string) => {
    const { ICE } = jest.requireActual('../../../lib/iceSheets');
    const patch = ICE.epochs.flatMap((e: { patches: { file: string }[] }) => e.patches).find((p: { file: string }) => url.endsWith(p.file));
    return { width: patch.width, height: patch.height, data: new Uint8Array(patch.width * patch.height * 4) };
  },
}));
jest.mock('../../../lib/iceSheets', () => {
  const real = jest.requireActual('../../../lib/iceSheets');
  return { ...real, iceCoverPixels: () => new Uint8ClampedArray(4) }; // smoothing every mask is slow, and not what is asked here
});

const settle = () => act(async () => void (await new Promise((done) => setTimeout(done, 0))));
const mount = async (time: number, { look = 'whole' as FlatMapLook, zoom = 0 } = {}) => {
  const hook = renderHook((p) => useTerrainLayers(p.time, p.look, p.zoom), { initialProps: { time, look, zoom } });
  for (let i = 0; i < 5; i++) await settle();
  return hook;
};
const depth = (layer: Layer) => {
  const p = layer.props.parameters as { depthWriteEnabled?: boolean; depthCompare?: string };
  return [p.depthWriteEnabled, p.depthCompare];
};
const drawn = (layers: Layer[]) => layers.map((l) => [l.id, ...depth(l), Number(l.props.opacity.toFixed(4))]);
/** A data year well inside an ice epoch, so no other epoch is handing over. */
const YEAR = 1500;
/** The last year of an ice epoch (public/ice/ice_sheets.json): it is half handed over to the next, so both are drawn. */
const ICE_EDGE_YEAR = -19300;

// First in the file: whether the server has these pictures is asked once a page, so any test before it would settle the answer.
test('past-water pictures are asked for again after the line drops, not given up for the session', async () => {
  // 7000 BCE is a past-water year (lib/pastWater.ts): its picture comes from /terrain/pastwater/.
  const pastWaterAsked = () => asked().filter((url) => url.includes('/pastwater/')).length;
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  fetchMock.mockImplementation(async () => Promise.reject(new Error('offline')));
  const hook = await mount(-7000);
  expect(pastWaterAsked()).toBeGreaterThan(0);
  fetchMock.mockReset().mockImplementation(async () => ok());
  hook.rerender({ time: -6000, look: 'whole', zoom: 0 });
  for (let i = 0; i < 5; i++) await settle();
  expect(pastWaterAsked()).toBeGreaterThan(0);
  warn.mockRestore();
});

test('at a data year: one Earth, which writes depth, and the relief over it', async () => {
  const { result } = await mount(YEAR);
  const ids = result.current.layers.map((l) => l.id).filter((id) => !id.startsWith('ice-'));
  expect(ids).toEqual(['terrain-1500', 'terrain-relief']);
  expect(depth(result.current.layers[0])).toEqual([true, 'less-equal']);
});

test('between data years: the later Earth is laid over the earlier one at its share, and writes no depth', async () => {
  const { result } = await mount(-1500);
  expect(result.current.era?.shown).toEqual({ y0: -2000, y1: -1000 });
  expect(drawn(result.current.layers).slice(0, 2)).toEqual([
    ['terrain--2000', true, 'less-equal', 1],
    ['terrain--1000', false, 'less-equal', Number(linearOpacity(0.5).toFixed(4))],
  ]);
});

test('under the close-up only the backdrop is left, and it hides nothing', async () => {
  const { result } = await mount(ICE_EDGE_YEAR, { look: 'backdrop' });
  expect(result.current.layers.map((l) => l.id).every((id) => /^terrain--\d+$/.test(id))).toBe(true);
  expect(result.current.layers.map(depth).every(([writes]) => writes === false)).toBe(true);
  expect(result.current.era?.ice?.masks.length).toBeGreaterThan(0);
});

test('while the 3D ground is still arriving the flat map is whole under it, but hides none of it', async () => {
  const whole = await mount(ICE_EDGE_YEAR);
  const under = await mount(ICE_EDGE_YEAR, { look: 'under' });
  expect(under.result.current.layers.map((l) => l.id)).toEqual(whole.result.current.layers.map((l) => l.id));
  expect(depth(whole.result.current.layers[0])).toEqual([true, 'less-equal']);
  expect(depth(under.result.current.layers[0])).toEqual([false, 'less-equal']);
});

test('while the ice hands over, both epochs are drawn over the relief, each patch once, never hidden by the ground', async () => {
  const { result } = await mount(ICE_EDGE_YEAR);
  const ids = result.current.layers.map((l) => l.id);
  expect(new Set(ids).size).toBe(ids.length);
  const ice = result.current.layers.slice(ids.indexOf('terrain-relief') + 1);
  expect(ice.length).toBeGreaterThan(3); // more patches than one epoch has regions
  expect(ice.every((l) => l.id.startsWith('ice-') && depth(l).join() === 'false,always')).toBe(true);
});

test('the Earth on screen stays until the next one is in', async () => {
  const hook = await mount(-5000);
  let release!: () => void;
  const held = new Promise<void>((done) => (release = done));
  fetchMock.mockImplementation(async () => held.then(ok));
  hook.rerender({ time: -40000, look: 'whole', zoom: 0 });
  await settle();
  expect(hook.result.current.era?.shown.y0).toBe(-5000);
  expect(hook.result.current.layers[0].id).toBe('terrain--5000');
  release();
  for (let i = 0; i < 5; i++) await settle();
  expect(hook.result.current.layers[0].id).toBe('terrain--40000');
  expect(asked().some((url) => url.includes('40000'))).toBe(true);
});
