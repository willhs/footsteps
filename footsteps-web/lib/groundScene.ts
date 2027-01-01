// Which painted scene fits a spot at a year, for the hover card's ground view (docs/ops/ground-view.md).
// The pictures are imagined; this only chooses one and says which facts it was chosen from.
import { celsius } from './estimate';
import scenes from './groundScenes.json';
import type { HabitatCell } from './habitat';
import { WayOfLife, type WayOfLifeValue } from './waysOfLife';

export type Era = keyof typeof scenes.eras;
export type SceneId = `${string}-${Era}`;

/** The Ice Age ends here for picture purposes (Greenland-ice-core end of the Younger Dryas, ~9,700 BCE). */
export const GLACIAL_END = -9700;

/** The scenes that have a picture to generate. A scene id is `${landscape}-${era}`. */
export const SCENE_IDS: ReadonlySet<string> = new Set(scenes.scenes.map((s) => `${s.landscape}-${s.era}`));

const LANDSCAPE_OF_BIOME: ReadonlyMap<string, string> = new Map(
  Object.entries(scenes.landscapes).flatMap(([landscape, l]) =>
    ('biomes' in l ? l.biomes : []).map((biome) => [biome, landscape] as const),
  ),
);

export function landscapeOf(h: HabitatCell): string | null {
  if (h.surface === 'ice') return 'ice';
  return h.surface === 'land' && h.biome ? (LANDSCAPE_OF_BIOME.get(h.biome) ?? null) : null;
}

/** What the people of each way of life are doing in the picture. A town is fed by farms (the map calls a cell a town only once crops had
 * arrived), and has no picture of its own. */
const DOING: Record<WayOfLifeValue, 'foraging' | 'farming' | 'herding'> = {
  [WayOfLife.Forager]: 'foraging',
  [WayOfLife.Farmer]: 'farming',
  [WayOfLife.Herder]: 'herding',
  [WayOfLife.Urban]: 'farming',
};

/** The era that decides the picture: farming or herding where people lived by it, else the climate age. */
export function eraFor(time: number, way: WayOfLifeValue | null): Era {
  const doing = way === null ? null : DOING[way];
  if (doing === 'farming' || doing === 'herding') return doing;
  return time < GLACIAL_END ? 'glacial' : 'holocene';
}

/** A scene for the spot, with the nearest era when the exact one was not painted; null at sea or without a biome. */
export function sceneFor(
  h: HabitatCell | null,
  time: number,
  way: WayOfLifeValue | null,
): { id: SceneId; era: Era; landscape: string } | null {
  const landscape = h && landscapeOf(h);
  if (!landscape) return null;
  const wanted = eraFor(time, way);
  for (const era of new Set<Era>([wanted, 'holocene', 'glacial'])) {
    const id = `${landscape}-${era}` as SceneId;
    if (SCENE_IDS.has(id)) return { id, era, landscape };
  }
  return null;
}

export type GroundView = {
  scene: SceneId;
  /** The facts the scene was chosen from, in the words the card uses. */
  basis: string[];
  /** Set when the exact era was not painted and the nearest was used. */
  note?: string;
};

const ERA_NAME: Record<Era, string> = {
  glacial: 'Ice Age',
  holocene: 'warm-period',
  farming: 'farming-era',
  herding: 'herding-era',
};

export function groundView(i: {
  time: number;
  habitat: HabitatCell | null;
  /** The people's way of life as the map draws it (lib/waysOfLife.ts); null where no one lives. */
  way: WayOfLifeValue | null;
}): GroundView | null {
  const found = sceneFor(i.habitat, i.time, i.way);
  if (!i.habitat || !found) return null;
  const { habitat: h } = i;
  const basis = [
    h.surface === 'ice' ? 'Land ice' : (h.biome ?? 'Land'),
    h.tempC !== null ? celsius(h.tempC) : null,
    i.way === null ? null : DOING[i.way],
  ].filter((b): b is string => b !== null);
  const wanted = eraFor(i.time, i.way);
  return {
    scene: found.id,
    basis,
    ...(found.era !== wanted && found.landscape !== 'ice' && { note: `Nearest picture: ${ERA_NAME[found.era]}` }),
  };
}

export const groundImageUrl = (id: SceneId, version: number) => `/ground/${id}.webp?v=${version}`;
