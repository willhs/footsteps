// Slider years: every year in the raw HYDE data. Units and Grid modes draw
// each from a ~1 MB WebP (footstep-generator/grid_image.py).
export const TARGET_YEARS = [
  -10000, -9000, -8000, -7000, -6000, -5000, -4000, -3000, -2000, -1000,
  0, 100, 200, 300, 400, 500, 600, 700, 800, 900,
  1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900,
];

// Modelled population images (footstep-generator/prehistory_population.py): every
// 1,000 years from 100,000 BCE to 11,000 BCE, 0.5° cells. Same encoding and
// URL scheme as the HYDE years; the decoder upsamples them to HYDE's cell size.
// These are a MODEL, not data: every screen that shows them says "modelled".
export const MODELLED_YEARS: readonly number[] = Array.from({ length: 90 }, (_, i) => -100000 + i * 1000);

/** The modelled people images' cache buster (`/grid/humans_{year}.webp?v=`, years before HYDE). Bump when they are regenerated:
 * Cloudflare caches /grid for a day. The HYDE years keep bare URLs: they have not been republished since.
 * v2: the Philippines row (Tabon, 47 ka; 91eb9cf) reached the published images (2026-12-06). */
export const MODELLED_GRID_VERSION = 2;

/** The HYDE years' cache buster, for `/grid/humans_{year}.webp?v=` and `/grid/landuse_{year}.png?v=`. Bump when any is regenerated.
 * v2: the 1950-2025 maps were republished (GHS blend) while Cloudflare still held the old ones and a cached 404 for 1950. */
export const HYDE_GRID_VERSION = 2;

// Method, sources and limits of the modelled years (docs/research/0002).
export const MODEL_NOTES_URL =
  'https://github.com/willhs/footsteps/blob/main/docs/research/0002-pre-hyde-population-model/research.md';

// People images after HYDE's last year (footstep-generator/modern_population.py, research 0021): from 1980
// GHS-POP R2023A (JRC), each scaled per UN region to UN WPP 2024 totals; 1950-1970 a rough per-cell blend of
// HYDE 1900 and GHS-POP 1975. No terrain or land-use change of their own (land use is 1900's).
export const MODERN_YEARS: readonly number[] = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020, 2025];
// The first modern year mapped from GHS-POP; the years between 1900 and this one are labelled rough.
export const GHS_POP_FROM = 1980;

// Every year that has a population image: modelled, measured (HYDE), then the rough modern years.
export const PEOPLE_YEARS: readonly number[] = [...MODELLED_YEARS, ...TARGET_YEARS, ...MODERN_YEARS];

// Years with pre-built dot tiles (Dots mode; ~10-40 min and ~0.7 GB each).
// Dots mode shows the nearest of these for any slider year.
export const DOT_TILE_YEARS = [
  -10000, -5000, -1000, 0, 500, 1000, 1500, 1800, 1900,
];

export function nearestDotTileYear(year: number): number {
  return DOT_TILE_YEARS.reduce((best, y) =>
    Math.abs(y - year) < Math.abs(best - year) ? y : best,
  );
}

// Terrain images (footstep-generator/terrain_image.py): every 1,000 years from
// 100,000 BCE, then every HYDE year from 0 CE so each carries its farmland.
// Every TARGET_YEAR is a terrain year.
export const TERRAIN_YEARS: readonly number[] = [
  ...Array.from({ length: 100 }, (_, i) => -100000 + i * 1000),
  ...Array.from({ length: 20 }, (_, i) => i * 100),
];

/** Terrain images' cache buster. Bump when the images are regenerated: Cloudflare caches /terrain for a day.
 * v3: farmland calibrated to the Blue Marble photo (2026-11-11). */
export const TERRAIN_VERSION = 3;

/**
 * The view a visit opens at without `?year`, `?lat`, `?lon` or `?zoom` (proposed 2026-11-29 for Will to judge;
 * docs/ops/first-visit.md has the alternatives). 1000 BCE over Eurasia and North Africa. The year stays 1000 BCE because
 * 100 CE's images are ~590 KB (18 %) heavier on first load.
 * Far out enough for the firelight (below zoom 4.8), so the first people do not wait for the settlement model.
 * A narrow screen (a phone held upright) opens further out.
 */
export const OPENING = { year: -1000,latitude: 30, longitude: 62, zoom: 2.4, narrowZoom: 1.8, narrowBelowPx: 640 } as const;

/** The year a visit opens at without `?year=`. */
export const DEFAULT_TIME: number = OPENING.year;
