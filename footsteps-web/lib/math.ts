export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** GLSL's smoothstep: 0 up to `a`, 1 from `b`, an S-curve between. */
export function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
