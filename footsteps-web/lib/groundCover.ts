// The close-up ground's per-vertex cover: what the ground shaders paint on a point, as the two numbers its mesh vertex carries in texCoords.
// One encoding, read three ways: the mesh writes it (lib/close3d.ts buildTerrainMesh, `coverFor`), and the shaders that read it
// (layers/groundDetail.ts: biome detail and wind; layers/skyLight.ts: open water and its shore) take their thresholds from
// `COVER_SHADER_MODULE`, built from the same constants, so the GPU's water line cannot drift from the CPU's.
//
// The two numbers are interpolated across a triangle, so each is a smooth axis, never a class id:
// - `dryCold`: 0 desert sand, 1 grass, 2 ice or snow. Grass sits between, so a blend across a biome edge passes through a natural
//   neighbour (steppe between desert and tundra).
// - `layer`: COVER_WATER (−1) open water (no detail); COVER_WET (−0.5) wet low ground (reeds, pools), fading to 0 (bare of trees) and up
//   to 1 (closed tree canopy: the share of the ground under crowns). The shoreline is where it crosses COVER_SHORE, halfway between
//   water and wet ground.

export type Cover = { dryCold: number; layer: number };

/** `layer` of open water. */
export const COVER_WATER = -1;
/** `layer` of wet low ground. */
export const COVER_WET = -0.5;
/** `layer` at the shoreline: below it a fragment is open water, above it land (wet ground included). */
export const COVER_SHORE = (COVER_WATER + COVER_WET) / 2;
/** `dryCold` of grass, the middle of the axis. */
export const COVER_GRASS = 1;
/** Cover of land in a mesh built `lit` without `cover`: only the water/land split is read (layers/skyLight.ts). */
export const LIT_LAND: Cover = { dryCold: COVER_GRASS, layer: 0 };

const glslFloat = (x: number) => (Number.isInteger(x) ? x.toFixed(1) : String(x));

/** The encoding for the fragment shaders. `coverWater(layer)`: 1 in open water, 0 on land, a hard step at the shoreline (the sky's water
 * softens it itself); `coverOffshore(layer)`: 0 at the shoreline, 1 a vertex out (at COVER_WATER); `coverWet(layer)`: 0 on dry land, 1 on wet
 * low ground (at or below COVER_WET). */
const COVER_GLSL = /* glsl */ `
const float COVER_WATER = ${glslFloat(COVER_WATER)};
const float COVER_WET = ${glslFloat(COVER_WET)};
const float COVER_SHORE = ${glslFloat(COVER_SHORE)};
bool coverIsLand(float layer) {
  return layer > COVER_SHORE;
}
float coverOffshore(float layer) {
  return clamp((COVER_SHORE - layer) / (COVER_SHORE - COVER_WATER), 0.0, 1.0);
}
float coverWet(float layer) {
  return clamp(layer / COVER_WET, 0.0, 1.0);
}
`;

/** A luma.gl shader module (fragment code only, no uniforms) for every extension that reads the cover: modules are joined by name, so two
 * extensions on one layer declare it once. */
export const COVER_SHADER_MODULE = { name: 'groundCover', fs: COVER_GLSL } as const;
