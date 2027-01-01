// Today's rivers take the light of the ground they lie on (riverFeature.ts).
import type { SceneLight } from '@/lib/sky';
import { decodeRivers, type RiverPath } from '@/lib/rivers';
import { SKY_TINT } from './look';
import { riverFeature } from './riverFeature';
import type { CloseUpContext, GroundTile } from './tileFeature';

// ES-only, pulled in by deck.gl's text layer; no text is drawn here.
jest.mock('@mapbox/tiny-sdf', () => class {});

const rivers = decodeRivers({ version: 1, scale: 10000, rivers: [[1, 0, 0, 1000, 0]] });
const paths: RiverPath[] = [{ path: [[0, 0, 0], [0.1, 0, 0]], width: 100 }];
const tile = { id: 't' } as GroundTile;
/** The close-up's own night shade, which its sublayers inherit unless a feature replaces the extensions. */
const night = { extensionName: 'NightExtension' };

const layerUnder = (light: SceneLight | null) => {
  const ctx = { light, subLayerProps: () => ({ extensions: [night] }) } as unknown as CloseUpContext;
  const [layer] = riverFeature(rivers).layers(tile, paths, ctx);
  return layer.props as { extensions?: unknown[]; skyLight?: SceneLight };
};

test("with the sky's light, rivers are tinted and hazed like the rest of the ground, and not shaded for night twice", () => {
  const light = { key: 'dusk' } as unknown as SceneLight;
  const props = layerUnder(light);
  expect(props.extensions).toEqual([SKY_TINT]);
  expect(props.skyLight).toBe(light);
});

test("without it, rivers are drawn in their own colour, as the ground is", () => {
  expect(layerUnder(null).extensions).toEqual([]);
});
