// The habitat lookup images (lib/habitat.ts reads them). Each is a 720 × 360 lossless WebP of ~70-90 KB, requested the
// first time the cursor rests on a year and kept.
import { readDataImage } from './dataImage';
import { loads } from './loadOnce';

const lookups = loads<string, Uint8ClampedArray>();

/** RGBA pixels of a lookup image, byte-exact. */
export function loadLookup(url: string): Promise<Uint8ClampedArray> {
  return lookups.get(url, async () => (await readDataImage(url, 'Habitat')).data);
}
