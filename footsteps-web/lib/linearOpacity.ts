/** deck.gl draws a layer's `opacity` prop as `opacity ** (1 / 2.2)` (`@deck.gl/core` shaderlib/misc/layer-uniforms.js), a
 * perceptual curve: 0.04 shows as 0.23, and 0.5 as 0.73. */
export const DECK_OPACITY_GAMMA = 2.2;

/** The `opacity` prop that draws at alpha `share` (0..1). Use it wherever two layers cross-fade over time: with deck.gl's
 * curve, a pair of additive fires at 0.5 each was 46 % brighter than either year alone (a pulse mid-way between data
 * years), and a fading-out layer at 0.04 still showed at a quarter strength before vanishing (a pop at the end). */
export function linearOpacity(share: number): number {
  return Math.min(1, Math.max(0, share)) ** DECK_OPACITY_GAMMA;
}
