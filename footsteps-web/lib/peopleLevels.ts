// How a population image stores people: level 0 is "no people", level q > 0 is expm1(q / LEVELS × log1p(MAX_PEOPLE)) people,
// R the high byte and G the low byte. Must match footstep-generator/grid_image.py (`quantise`, `dequantise`; keep LEVELS and
// MAX_PEOPLE in step). The one pair of conversions the grid decoder and the world corrections use.

/** Upper bound for people in one ~85 km² cell. */
export const MAX_PEOPLE = 5_000_000;
/** The top quantisation level. */
export const LEVELS = 1023;
const LOG_MAX = Math.log1p(MAX_PEOPLE);

/** People at a level; 0 at level 0. */
export function levelToPeople(level: number): number {
  return Math.expm1((level / LEVELS) * LOG_MAX);
}

/** The nearest level holding `people`, never 0 (0 means empty): only for cells that have someone. */
export function peopleToLevel(people: number): number {
  return Math.min(LEVELS, Math.max(1, Math.round((Math.log1p(people) / LOG_MAX) * LEVELS)));
}
