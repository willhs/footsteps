// `prefers-reduced-motion` stops what only decorates (lib/motion.ts): each layer here hands its shader the same instant frame
// after frame. A layer that tells something, people walking about their day, is not one of them.
jest.mock('@deck.gl/layers', () => {
  const layer = () => class { static defaultProps = {}; draw() {} };
  return { ScatterplotLayer: layer(), IconLayer: layer(), SolidPolygonLayer: layer(), PathLayer: layer() };
});
jest.mock('@deck.gl/core', () => ({ LayerExtension: class {} }));
// The sun is the sun, moving or not: hold it, so only the animation clocks can change a frame.
jest.mock('../../../lib/sunShadow', () => ({ sunShadowNow: () => ({ east: 1, north: 0, strength: 1 }) }));
jest.mock('../../../lib/solarClock', () => ({ solarNowMs: () => 0 }));

import FireLayer from './FireLayer';
import TreeLayer from './TreeLayer';
import HerdLayer from './HerdLayer';
import { SmokeLayer, FirelightLayer } from './SmokeLayer';
import MorphScatterplotLayer from './MorphScatterplotLayer';
import { FieldDetail } from './groundDetail';
import SkyLight from './skyLight';
import { sceneLight } from '@/lib/sky';
import type { Weather } from '@/lib/weather';

const asks = { matches: false };
window.matchMedia = (() => asks) as unknown as typeof window.matchMedia;

const weatherRef = { current: { cover: 0.5, wind: [1, 0] } as Weather };

/** What one frame at `seconds` sends to the shader. */
function frame(layer: { prototype: object }, seconds: number): string {
  jest.spyOn(performance, 'now').mockReturnValue(seconds * 1000);
  let sent: object = {};
  const model = { shaderInputs: { setProps: (p: object) => (sent = p) } };
  const fake = {
    props: { weatherRef, skyLight: sceneLight(0, 0, 0) },
    context: { viewport: { longitude: 0, latitude: 0, pitch: 0, zoom: 12, projectionMatrix: new Array(16).fill(1), distanceScales: { unitsPerMeter: [1, 1, 1] } } },
    state: { model },
    getModels: () => [model],
  };
  (layer.prototype as { draw(this: object, params: object): void }).draw.call(fake, {});
  return JSON.stringify(sent);
}

afterEach(() => {
  asks.matches = false;
  jest.restoreAllMocks();
});

test.each([
  ['fires', FireLayer],
  ['trees', TreeLayer],
  ['herds', HerdLayer],
  ['smoke', SmokeLayer],
  ['firelight', FirelightLayer],
  ['the morphing marks', MorphScatterplotLayer],
  ['weather over the fields', FieldDetail],
  ['water ripples and shore foam', SkyLight],
] as const)('%s move, unless the visitor asks for less motion', (_, layer) => {
  expect(frame(layer, 20)).not.toBe(frame(layer, 40));
  asks.matches = true;
  expect(frame(layer, 60)).toBe(frame(layer, 80));
});
