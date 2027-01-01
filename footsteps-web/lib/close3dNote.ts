// The close-up's evidence note (its label and hover text): what on screen is measured, and which drawn layers are imagined
// (overlays/HowWeKnow.tsx). Built from what is on screen (lib/closeUp.ts `closeUpRules`), never from the flags.
import type { CloseUpRules } from './closeUp';

const RELIEF = "Relief is measured elevation, drawn 1.6 times taller; water sits at the year's sea level.";

/** The imagined layers drawn over the measured relief. */
export type Imagined = Partial<Pick<CloseUpRules, 'ground' | 'weather' | 'trees' | 'lit' | 'fields' | 'herds' | 'wild'>>;

/** `rivers`: not imagined but of the wrong date, so it adds to the hover text only. */
type Drawn = Imagined & Partial<Pick<CloseUpRules, 'rivers'>>;

/** `imagined`: the imagined layers by name. */
export function close3dNote({ ground = false, weather = false, trees = false, lit = false, fields = false, herds = false, wild = false, rivers = false }: Drawn = {}): { label: string; title: string; imagined: string[] } {
  const imagined: string[] = [];
  const how: string[] = [];
  if (rivers) how.push("Rivers are today's measured courses, not the past's.");
  if (trees) {
    imagined.push('trees');
    how.push('Tree types follow modelled biomes; individual trees, heights, density and household clearings are imagined.');
  }
  if (lit) {
    imagined.push('light');
    how.push(
      "The sun stands where the local sun clock puts it, but the light's colour, the haze, the sky and the moving water are imagined presentation, not data.",
    );
  }
  if (ground) {
    imagined.push('surface');
    how.push(
      "The biome under each patch of ground is modelled (Krapp biomes, Beyer climate). The surface drawn on it, grass tufts, tree crowns, sand ripples, ice cracks, reeds and rock bands, is imagined: a formula picks it from the biome, and its details are not found anywhere.",
    );
  } else how.push("Ground colour comes from the year's biome.");
  if (weather) {
    imagined.push('weather');
    how.push(
      "Cloud shadows and wind are imagined: how cloudy a place is follows its modelled rainfall (Beyer climate) and the wind direction its latitude, but the clouds, their speed (sped up to be seen) and the gusts in the grass are drawn by a formula, not recorded for that year.",
    );
  }
  if (fields) {
    imagined.push('fields and paths');
    how.push(
      "Fields, gardens, corrals, grazed grass and worn paths round each group are imagined: their layout is invented, how much land is farmed follows HYDE's cropland in the cell shared among its groups by head count (modelled), with at least half a hectare per villager, out to at most 2 km from a village (site-catchment studies), crops from the food table, tracks towards the nearest fresh water and the nearest neighbours.",
    );
  }
  if (herds) {
    imagined.push('herds');
    how.push(
      'Herds by herding camps and villages (close in) are imagined: which domestic animals had reached the place by the year comes from the food table (modelled), but how many there are, what they look like and where they stand are invented.' + (wild ? '' : ' No wild animals are drawn.'),
    );
  }
  if (wild) {
    imagined.push('wild herds');
    how.push(
      'Wild herds passing the camps are imagined: which animal comes from the natural ranges and extinction dates of large animals (modelled), but that a herd came by, its size, its looks and its path are invented.',
    );
  }
  return {
    imagined,
    label: imagined.length ? `3D: ground measured, ${imagined.join(' and ')} imagined` : '3D: ground measured',
    title: `${RELIEF} ${how.join(' ')}`,
  };
}
