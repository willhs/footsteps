// Seeded randomness. Where people, households and trees stand is drawn from these, so a seed gives the same numbers in every browser
// and thread, and the order of draws matters. No imports: the grid worker reads it.

/** A small, fast, seeded generator (mulberry32), each number in [0, 1). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash of two or three integers to uint32. */
export function hash32(a: number, b: number, c = 0): number {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Hash of two integers to [0, 1). */
export const hash2 = (a: number, b: number): number => hash32(a, b) / 4294967296;
/** Hash of three integers to [0, 1). */
export const hash3 = (a: number, b: number, c: number): number => hash32(a, b, c) / 4294967296;

/** The low or high 16 bits of a hash as [0, 1): two numbers from one hash. */
export const lo16 = (h: number): number => (h & 0xffff) / 65536;
export const hi16 = (h: number): number => (h >>> 16) / 65536;
