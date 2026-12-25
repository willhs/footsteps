// How the close-up's parts are lit and shaded, shared by the ground and every feature: one instance of each shader extension, and the
// props that go with them, so a feature asks for "the ground's shading" or "lit like a thing standing on the ground" instead of repeating
// the sky and weather wiring.
import type { LayerExtension } from '@deck.gl/core';
import { ZOOM } from '../../hooks/peopleView';
import GroundDetail, { FieldDetail } from '../groundDetail';
import SkyLight, { SkyBackdrop, SkyTint } from '../skyLight';
import type { CloseUpContext } from './tileFeature';

export const GROUND_DETAIL = new GroundDetail();
export const SKY_LIGHT = new SkyLight();
export const SKY_TINT = new SkyTint();
/** For the flat era backdrop under the close-up (hooks/useCloseUp.ts), so the plain beyond the 3D tiles hazes too. */
export const SKY_BACKDROP = new SkyBackdrop();
export const FIELD_DETAIL = new FieldDetail();

/** Colours that carry their own light (a baked hillshade, or SkyLight's): lit flat by deck.gl. */
export const FLAT_MATERIAL = { ambient: 1, diffuse: 0, shininess: 1, specularColor: [0, 0, 0] as [number, number, number] };
/** Shadows lie on the ground: tested against it, written to no depth, pulled a little towards the camera so the ground does not hide them. */
export const SHADOW_DEPTH = { depthWriteEnabled: false, depthCompare: 'less-equal', depthBias: -4, depthBiasSlopeScale: -4 } as const;
/** Shadows of trees, dwellings and hearths (lib/sunShadow.ts) are drawn from this zoom, where a crown is a few pixels across. */
export const SHADOW_ZOOM = 13;

/** Share 0..1 of the people faded in at a zoom (smoothstep from just before ZOOM.peopleIn to ZOOM.peopleFull). */
export function peopleFade(zoom: number): number {
  const t = Math.min(1, Math.max(0, (zoom - ZOOM.peopleIn + 0.4) / (ZOOM.peopleFull - ZOOM.peopleIn)));
  return t * t * (3 - 2 * t);
}

/** Props of a mesh drawn as the ground (the ground itself, and the ground again with the fields' washes painted in): the biome and weather
 * in GroundDetail, the sky's light, haze and water in SkyLight. GroundDetail comes first: SkyLight lights what it painted. */
export function groundShading(ctx: CloseUpContext) {
  const { detail, weather, light } = ctx;
  return {
    extensions: [...(detail || weather ? [GROUND_DETAIL] : []), ...(light ? [SKY_LIGHT] : [])],
    groundBiome: detail,
    weatherRef: weather ? ctx.weatherRef : null,
    ...(light ? { skyLight: light } : {}),
  };
}

/** Props of a thing standing on the ground (trees, fields, yards, dwellings): `own` extensions, then the sky's tint and haze (SkyTint) so its
 * daylight colours dim with the ground's light and fade into the same distance haze. */
export function standingLight(ctx: CloseUpContext, own: readonly LayerExtension[] = []) {
  const { light } = ctx;
  return {
    extensions: [...own, ...(light ? [SKY_TINT] : [])],
    ...(light ? { skyLight: light } : {}),
  };
}
