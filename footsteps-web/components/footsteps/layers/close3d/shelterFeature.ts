// Dwellings standing on the ground (`?shelters=0` off; layers/shelters.ts): one instanced mesh layer per shape and material (a handful in any
// view), so it stays cheap; first their yards and shadows, which lie on the ground; and the open hearths of camps (campLook.ts), real size,
// from HEARTH_ZOOM. Each stands on the tile's height under it, never where the year's world (lib/worldAt.ts) says sea, past water or ice.
import type { Layer } from '@deck.gl/core';
import { ScatterplotLayer } from '@deck.gl/layers';
import { SimpleMeshLayer } from '@deck.gl/mesh-layers';
import { EXAGGERATION, type Bbox } from '@/lib/close3d';
import { groundAt } from '@/lib/demTiles';
import { dwellingGrow, PLAIN_LOOK, roofColour, YARD_RADIUS, YARD_RGBA, type DwellingLook } from '@/lib/dwellingLook';
import type { WorldAt } from '@/lib/worldAt';
import { FORM_OF, GroundShadowLayer, ShelterLook, SURFACE_OF, hearthMeshes } from '../campLook';
import { stands, type Wet } from '../households';
import { shelterMeshes, type Shelter } from '../shelters';
import { FLAT_MATERIAL, SHADOW_DEPTH, SHADOW_ZOOM, standingLight } from './look';
import type { TileFeature } from './tileFeature';

const SHELTER_MESHES = shelterMeshes();
const SHELTER_LOOK = new ShelterLook();
const HEARTH_MESHES = hearthMeshes();
/** Open hearths (real size, ~1.3 m across) are drawn from this zoom, where they are a few pixels wide. */
export const HEARTH_ZOOM = 16.5;
/** Metres a hearth is lifted over the ground mesh, so the relief's facets do not cut its stones. */
const HEARTH_LIFT_M = 0.3;
/** Metres lifted above the ground mesh so a hut's floor is not cut by the 4-pixel-step relief. */
const SHELTER_LIFT_M = 1;

type Standing = { shelter: Shelter; position: [number, number, number] };

/** Wet by this tile's own heights; a point off the tile is not judged. */
const tileWet = (heights: Float32Array, bbox: Bbox, world: WorldAt): Wet => (lon, lat) => {
  const h = groundAt(heights, bbox, lon, lat);
  return h !== null && world.wet(lon, lat, h);
};

/** Every dwelling inside a tile, lifted to the tile's ground height there; those the world calls sea, past water or ice are left out. */
function standingOn(heights: Float32Array, bbox: Bbox, shelters: readonly Shelter[], world: WorldAt): Standing[] {
  const out: Standing[] = [];
  const wet = tileWet(heights, bbox, world);
  for (const shelter of shelters) {
    const [lon, lat] = shelter.position;
    const h = groundAt(heights, bbox, lon, lat);
    if (h === null || !stands(wet, shelter.position)) continue;
    out.push({ shelter, position: [lon, lat, h * EXAGGERATION + SHELTER_LIFT_M] });
  }
  return out;
}

/** `look`: `?dwellings=` preview options for how the dwellings are drawn (lib/dwellingLook.ts). */
export function shelterFeature(shelters: readonly Shelter[], look: DwellingLook = PLAIN_LOOK): TileFeature<never> {
  return {
    id: 'shelters',
    triggers: () => [shelters, look],
    wants: () => shelters.length > 0,
    layers({ id, data: { heights }, bbox }, _built, ctx) {
      const { world, zoom, inherited, subLayerProps } = ctx;
      const standing = standingOn(heights, bbox, shelters, world);
      if (!standing.length) return [];
      // Fade in with the people, and grow so a hut stays readable (lib/dwellingLook.ts).
      const opacity = ctx.peopleFade;
      const grow = dwellingGrow(ctx.mpp, look);
      const out: Layer[] = [];
      // First, so the shadows lie on it.
      if (look.yard)
        out.push(new ScatterplotLayer<Standing>({
          ...subLayerProps(`${id}-shelter-yards`),
          id: `${id}-shelter-yards`,
          data: standing,
          getPosition: (s: Standing) => s.position,
          getRadius: (s: Standing) => (Math.max(s.shelter.size[0], s.shelter.size[1]) / 2) * grow * YARD_RADIUS,
          radiusUnits: 'meters',
          getFillColor: YARD_RGBA,
          stroked: false,
          opacity,
          pickable: false,
          ...standingLight(ctx, inherited),
          parameters: SHADOW_DEPTH,
        } as never));
      if (zoom >= SHADOW_ZOOM)
        out.push(new GroundShadowLayer<Standing>({
          ...subLayerProps(`${id}-shelter-shadows`),
          id: `${id}-shelter-shadows`,
          data: standing,
          getPosition: (s) => s.position,
          getRadius: (s) => (Math.max(s.shelter.size[0], s.shelter.size[1]) / 2) * grow,
          getCast: (s: unknown) => (s as Standing).shelter.size[2] * grow,
          opacity,
          extensions: inherited,
          parameters: SHADOW_DEPTH,
        }));
      const kinds = new Map<string, Standing[]>();
      for (const s of standing) {
        const k = `${s.shelter.shape}|${s.shelter.spec.material}`;
        const list = kinds.get(k);
        if (list) list.push(s);
        else kinds.set(k, [s]);
      }
      for (const [k, these] of kinds) {
        const { shape, spec } = these[0].shelter;
        out.push(new SimpleMeshLayer<Standing>(subLayerProps(`${id}-shelters-${k}`), {
          id: `${id}-shelters-${k}`,
          data: these,
          mesh: SHELTER_MESHES[shape],
          getPosition: (s: Standing) => s.position,
          getColor: (s: Standing) => roofColour(s.shelter.rgb, look),
          getScale: (s: Standing) => s.shelter.size,
          getOrientation: (s: Standing) => [0, s.shelter.yaw, 0],
          sizeScale: grow,
          opacity,
          // ShelterLook lights it from the sun clock: deck.gl's own lights only pass the colour through.
          material: FLAT_MATERIAL,
          shelterSurface: SURFACE_OF[spec.material],
          shelterForm: FORM_OF[shape],
          ...standingLight(ctx, [SHELTER_LOOK, ...inherited]),
          pickable: true,
          parameters: { depthWriteEnabled: true, depthCompare: 'less-equal' },
        } as never));
      }
      if (zoom >= HEARTH_ZOOM - 0.5) {
        const hearths: { position: [number, number, number]; yaw: number }[] = [];
        for (const s of standing) {
          const at = s.shelter.hearth;
          if (!at) continue;
          const h = groundAt(heights, bbox, at[0], at[1]);
          if (h === null || !stands(tileWet(heights, bbox, world), at, s.shelter.position)) continue;
          hearths.push({ position: [at[0], at[1], h * EXAGGERATION + HEARTH_LIFT_M], yaw: s.shelter.yaw });
        }
        const fade = Math.min(1, Math.max(0, zoom - (HEARTH_ZOOM - 0.5)));
        const part = (name: string, mesh: object, extensions: Layer['props']['extensions'], material: object) =>
          new SimpleMeshLayer<(typeof hearths)[number]>(subLayerProps(`${id}-${name}`), {
            id: `${id}-${name}`,
            data: hearths,
            mesh: mesh as never,
            getPosition: (d) => d.position,
            getColor: [255, 255, 255],
            getOrientation: (d) => [0, d.yaw, 0],
            opacity: fade * opacity,
            material,
            extensions,
            pickable: false,
            parameters: { depthWriteEnabled: true, depthCompare: 'less-equal' },
          });
        if (hearths.length) {
          out.push(part('hearths', HEARTH_MESHES.hearth, inherited, { ambient: 0.75, diffuse: 0.35, shininess: 1, specularColor: [0, 0, 0] }));
          // The embers are not lit or shaded by night: they are the light.
          out.push(part('embers', HEARTH_MESHES.embers, [], { ambient: 1, diffuse: 0, shininess: 1, specularColor: [0, 0, 0] }));
        }
      }
      return out;
    },
  };
}
