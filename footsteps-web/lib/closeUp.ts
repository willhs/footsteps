// What the close-up shows for one view and one set of flags: the rules, in one place (docs/ops/close-up-scene.md).
// Pure; components/footsteps/hooks/useCloseUp.ts reads the flags and builds the layer from these answers.
import { CLOSE3D_ZOOM } from './close3d';
import { smoothstep } from './math';
import { hasLandUse } from './provenance';
import { viewBlend, type PeopleMode } from '@/components/footsteps/hooks/peopleView';
import type { Shelter } from '@/components/footsteps/layers/shelters';
import type { TreeClearing } from './trees';

/** The URL flags the close-up reads (lib/flagRegistry.js). */
export type CloseUpFlags = Readonly<{
  close3d: boolean;
  sky: boolean;
  shelters: boolean;
  trees: boolean;
  fields: boolean;
  smoke: boolean;
  ground: boolean;
  weather: boolean;
  rivers: boolean;
  terrain_tiles: boolean;
  herds: boolean;
  wild: boolean;
}>;

/** Everything off: the static HTML and the first client render know nothing about the address. */
export const NO_CLOSE_UP_FLAGS: CloseUpFlags = {
  close3d: false,
  sky: false,
  shelters: false,
  trees: false,
  fields: false,
  smoke: false,
  ground: false,
  weather: false,
  rivers: false,
  terrain_tiles: false,
  herds: false,
  wild: false,
};

/** The 3D ground is mounted half a zoom before CLOSE3D_ZOOM, so it is there on arrival. */
export const CLOSE_UP_FROM_ZOOM = CLOSE3D_ZOOM - 0.5;

/** Trees are drawn from this zoom. */
export const TREES_FROM_ZOOM = 11;

/** Herd animals fade in over this zoom: from where a flock reads as animals rather than specks (a person is a print until
 * PeopleLayer.ts FIGURE_ZOOM, but an animal is several times a person's size). */
export const HERD_ZOOM = { from: 15, full: 16 } as const;
/** 0 below HERD_ZOOM, 1 above, smoothly. */
export function herdFade(zoom: number): number {
  const t = Math.min(1, Math.max(0, (zoom - HERD_ZOOM.from) / (HERD_ZOOM.full - HERD_ZOOM.from)));
  return t * t * (3 - 2 * t);
}

/** Passing wild herds fade in over this zoom: they are bigger than the domestic ones, and cross the whole view. */
export const WILD_ZOOM = { from: 14, full: 14.8 } as const;
/** 0 below WILD_ZOOM, 1 above, smoothly. */
export const wildFade = (zoom: number): number => smoothstep(WILD_ZOOM.from, WILD_ZOOM.full, zoom);

/** What the close-up knows of the view. `mode`: the people look (`?mode=grid` draws no people, so nothing that stands round them).
 * `year`: the data year the land round the groups is read at. */
export type CloseUpView = { zoom: number; globe: boolean; settlements: boolean; mode: PeopleMode; year: number };

export type CloseUpRules = Readonly<{
  /** The map may show the 3D ground at some zoom: the flag is on and the map is flat (not the globe). */
  onMap: boolean;
  /** The 3D ground is on screen. */
  on: boolean;
  /** Lit by the sun clock, hazed into a sky, with the camera lifted over high ground (`?sky=`). */
  lit: boolean;
  /** The biome's surface painted on the ground (`?ground=`). */
  ground: boolean;
  /** Cloud shadows and gusts (`?weather=`). */
  weather: boolean;
  /** Today's rivers on the ground (`?rivers=`). */
  rivers: boolean;
  /** Biome trees (`?trees=`), from TREES_FROM_ZOOM. */
  trees: boolean;
  /** The dwellings in view are wanted: to draw them, or for the trees to clear round them. */
  dwellings: boolean;
  /** 3D dwellings stand in for the households' flat house icons. */
  homes3d: boolean;
  /** Fields, gardens and paths round the groups in view: where people are drawn, in the years with land use. */
  fields: boolean;
  /** Domestic herds by the camps and villages in view, from HERD_ZOOM. */
  herds: boolean;
  /** Wild herds passing the groups in view, from WILD_ZOOM (`?wild=1`). */
  wild: boolean;
  /** The hearths in view are wanted, for smoke and firelight (the flat map has them too). */
  hearths: boolean;
}>;

/** What is on screen (the close-up's label is built from this, lib/close3dNote.ts) and what must be built for it. `settlements`: the
 * settlement model is on; homes, fields and hearths are all part of it. */
export function closeUpRules(flags: CloseUpFlags, view: CloseUpView): CloseUpRules {
  const onMap = flags.close3d && !view.globe;
  const on = onMap && view.zoom >= CLOSE_UP_FROM_ZOOM;
  const homes = flags.shelters && view.settlements;
  /** The groups' people are drawn, and with them what stands or lies round each group. */
  const groups = on && view.settlements && viewBlend(view.zoom, view.mode).people > 0;
  return {
    onMap,
    on,
    lit: on && flags.sky,
    ground: on && flags.ground,
    weather: on && flags.weather,
    rivers: on && flags.rivers,
    trees: on && flags.trees && view.zoom >= TREES_FROM_ZOOM,
    dwellings: on && (homes || flags.trees),
    homes3d: on && homes,
    fields: groups && flags.fields && hasLandUse(view.year),
    herds: groups && flags.herds && view.zoom > HERD_ZOOM.from,
    wild: groups && flags.wild && view.zoom > WILD_ZOOM.from,
    hearths: flags.smoke && view.settlements,
  };
}

/** Trees are cleared at least this far round a dwelling (metres): a yard and the ground trodden around it (imagined). */
const CLEARING_MIN_RADIUS_M = 18;
/** A big roof clears this many times its own width (imagined). */
const CLEARING_ROOF_WIDTHS = 2;

const NO_SHELTERS: readonly Shelter[] = [];
const NO_CLEARINGS: readonly TreeClearing[] = [];

/** What stands on the close-up ground: the dwellings drawn (`?shelters=`) and the clearings the trees leave round them (`?trees=`).
 * With `?settlements=0` and trees on, the dwellings are still drawn (they are what the trees were cleared for). */
export function standingOnGround(flags: CloseUpFlags, inView: readonly Shelter[]): { shelters: readonly Shelter[]; clearings: readonly TreeClearing[] } {
  return {
    shelters: flags.shelters ? inView : NO_SHELTERS,
    clearings: flags.trees && inView.length
      ? inView.map((s) => ({ position: s.position, radius: Math.max(CLEARING_MIN_RADIUS_M, s.size[0] * CLEARING_ROOF_WIDTHS) }))
      : NO_CLEARINGS,
  };
}
