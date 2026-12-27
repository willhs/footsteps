import { WebMercatorViewport } from '@deck.gl/core';
import { smoothstep } from '@/lib/math';
import { WORLD, type Region } from './unitRegion';

/** How people are drawn. `auto` (the default) picks the look from zoom; the
 * others are debug overrides reached with `?mode=`. */
export type PeopleMode = 'auto' | 'units' | 'grid';
export const PEOPLE_MODES: PeopleMode[] = ['auto', 'units', 'grid'];
/** The look draws groups and people (the zoom-chosen view, or `units`), not one dot per cell (`grid`). */
export const showsGroups = (mode: PeopleMode): boolean => mode === 'auto' || mode === 'units';

/** Everything zoom decides about the people layers; all continuous in zoom,
 * so zooming changes uniforms and opacities, never the uploaded marks. */
export type ViewBlend = {
  glow: number; // density texture opacity
  units: number; // unit marks opacity; 0 means units are not built at all
  minPx: number; // smallest drawn radius of a unit mark
  brightness: number; // alpha multiplier for bands and villages
  pickable: boolean; // close zoom: a click names the group under the cursor
  people: number; // street-level zoom: individual people (group marks fade out)
  settle: number; // 1 = groups breathe (fire flicker); 0 = still (close in)
  halo: number; // px: smallest fire sprite for a band or village
  shade: number; // 0..1: how much the ground darkens under a mark, so it reads on any ground
};

// A ~9 km cell is 3.3 px at zoom 4.8, 7 px at 5.8 and 10 px at 6.4 (512 px world, 4320 cells).
// Between the globe and the groups the fires are the middle level: every fire is drawn from about zoom 4 (FireLayer
// fireVisibleFraction), and they hold until 5.6, where cells are big enough (~8 px) for the groups not to read as one dense
// smear. Before 2026-11-28 the groups came in at 4.6-5.4, at 3-5 px a cell.
export const ZOOM = {
  unitsIn: 5.6, // units start to fade in
  unitsFull: 6.4, // units fully drawn
  glowGone: 6.4, // glow has faded out under the units
  groups: 7, // marks are big enough to click one by one
  peopleIn: 11.5, // individual people start to appear (~60 m per pixel)
  peopleFull: 12.5, // people fully drawn, group marks gone
} as const;

/** Zoom levels before the groups start to fade in (ZOOM.unitsIn) at which their data starts building, so it is ready on arrival. */
const UNITS_PREFETCH_ZOOMS = 0.8;
/** From this zoom the auto view builds the groups, which morph between both data years either side of the time. */
export const GROUPS_BUILD_ZOOM = ZOOM.unitsIn - UNITS_PREFETCH_ZOOMS;

/** 0..1, how far the far-out fires have slid from their places onto their groups': from where the groups are built to where they start
 * to show. A cell is 5 to 8 px there, so the slide is a few pixels. */
export const fireGather = (zoom: number): number => smoothstep(GROUPS_BUILD_ZOOM, ZOOM.unitsIn, zoom);

/** From this zoom every group is drawn: where the close-up starts (lib/closeUp.ts) and homes, fields and names stand round groups. */
export const ALL_GROUPS_ZOOM = 8;

/** Groups that take a fire's place. The cross-fade (ZOOM.unitsIn to unitsFull) shrinks the ground on screen this many times (4 a
 * zoom level), so this many groups for each fire leave as many marks on screen after it as before. */
const GROUPS_PER_FIRE = 4 ** (ZOOM.unitsFull - ZOOM.unitsIn);

/** The share of groups drawn at a zoom: GROUPS_PER_FIRE for each fire where they take over (ZOOM.unitsIn), the rest added at a
 * steady rate as you zoom in, all of them from ALL_GROUPS_ZOOM. Drawing all at once put 15 or more groups where one fire had stood,
 * and thin country looked settled all over at one turn of the wheel. */
export function groupsShown(zoom: number, peoplePerGroup: number, peoplePerFire: number): number {
  const atHandover = Math.min(1, (GROUPS_PER_FIRE * peoplePerGroup) / peoplePerFire);
  if (!(atHandover > 0)) return 1;
  const left = Math.min(1, Math.max(0, (ALL_GROUPS_ZOOM - zoom) / (ALL_GROUPS_ZOOM - ZOOM.unitsIn)));
  return atHandover ** left;
}

/** The brightness of a mark when only a `shown` share of the groups is drawn: fewer marks, each brighter, up
 * to full strength, so a lone band in empty country can still be seen. */
export const brightnessWhenThinned = (brightness: number, shown: number): number => Math.min(1, brightness / Math.sqrt(shown));

/** Piecewise-linear through [zoom, value] stops, clamped at both ends. */
function ramp(stops: [number, number][], zoom: number) {
  if (zoom <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const [z1, v1] = stops[i];
    if (zoom <= z1) {
      const [z0, v0] = stops[i - 1];
      return v0 + ((v1 - v0) * (zoom - z0)) / (z1 - z0);
    }
  }
  return stops[stops.length - 1][1];
}

/** Marks go from ZOOM.groups, over the flat map, to their full shade here: where the close-up's ground first shows (lib/closeUp.ts CLOSE_UP_FROM_ZOOM). */
const SHADE_FULL_ZOOM = 7.5;

export function viewBlend(zoom: number, mode: PeopleMode): ViewBlend {
  const minPx = ramp([[3, 0.35], [ZOOM.unitsIn, 1.0], [ZOOM.unitsFull, 1.5], [7.5, 3.2], [9, 5]], zoom);
  // Close in, groups stop flickering in size: a mark should hold still under the cursor.
  const settle = 1 - smoothstep(6, 8.5, zoom);
  // Match the far-out firelight sprites (FireLayer: 4-13 px) where they hand over.
  // They go on growing a little until the people take over, over ground that grows busier.
  const halo = ramp([[ZOOM.unitsIn, 7], [7, 8], [9, 11], [ZOOM.peopleIn, 13]], zoom);
  // The close-up's ground (from zoom 7.5) is bright and speckled, and light added to it hardly shows.
  const shade = smoothstep(ZOOM.groups, SHADE_FULL_ZOOM, zoom);
  const brightness = ramp([[3, 0.3], [ZOOM.unitsIn, 0.6], [ZOOM.unitsFull, 0.6], [7, 1]], zoom);
  const pickable = zoom >= ZOOM.groups;
  if (mode === 'auto')
    return {
      glow: 1 - smoothstep(ZOOM.unitsIn, ZOOM.glowGone, zoom),
      units: smoothstep(ZOOM.unitsIn, ZOOM.unitsFull, zoom),
      minPx,
      brightness,
      pickable,
      people: smoothstep(ZOOM.peopleIn, ZOOM.peopleFull, zoom),
      settle,
      halo,
      shade,
    };
  if (mode === 'units')
    return {
      glow: 0,
      units: 1,
      minPx,
      brightness,
      pickable,
      people: smoothstep(ZOOM.peopleIn, ZOOM.peopleFull, zoom),
      settle,
      halo,
      shade,
    };
  return { glow: 0, units: 0, minPx, brightness, pickable: false, people: 0, settle, halo, shade };
}

type View = { longitude: number; latitude: number; zoom: number };

/** The lon/lat box on screen. Globe view uses the same Mercator box with a
 * wider margin (its degrees-per-pixel differ away from the equator). */
export function viewBounds(
  view: View,
  width: number,
  height: number,
): Region {
  const [west, south, east, north] = new WebMercatorViewport({
    ...view,
    width: Math.max(1, width),
    height: Math.max(1, height),
  }).getBounds();
  return normalise({ west, south, east, north });
}

/** Clamp latitude and collapse a box wider than the world to the whole world. */
function normalise(r: Region): Region {
  const south = Math.max(-90, r.south);
  const north = Math.min(90, r.north);
  return r.east - r.west >= 360
    ? { west: WORLD.west, south, east: WORLD.east, north }
    : { ...r, south, north };
}

const area = (r: Region) => (r.east - r.west) * (r.north - r.south);
const contains = (outer: Region, inner: Region) =>
  outer.west <= inner.west &&
  outer.east >= inner.east &&
  outer.south <= inner.south &&
  outer.north >= inner.north;

/** Pad by `margin` of the span on every side and snap outward to whole degrees,
 * so small pans keep the same region and nothing is rebuilt. */
export function padRegion(bounds: Region, margin: number): Region {
  const dx = (bounds.east - bounds.west) * margin;
  const dy = (bounds.north - bounds.south) * margin;
  return normalise({
    west: Math.floor(bounds.west - dx),
    east: Math.ceil(bounds.east + dx),
    south: Math.floor(bounds.south - dy),
    north: Math.ceil(bounds.north + dy),
  });
}

/** Keep the current region while it still covers the screen and is not much
 * bigger than needed (after zooming in); otherwise cut a new padded one. */
export function nextRegion(
  current: Region | null,
  bounds: Region,
  margin: number,
): Region {
  const screen = normalise(bounds);
  const padded = padRegion(screen, margin);
  if (current && contains(current, screen) && area(current) <= 4 * area(padded))
    return current;
  return padded;
}
