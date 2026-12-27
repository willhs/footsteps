'use client';

// What the place card says about one spot at one year: gathers the lookups (habitat, people, land use, animals, food, languages, ice)
// and lets lib/hoverCard.ts choose the words. Used by the card while hovering, once clicked, and under an open person.
import { useMemo } from 'react';
import { biomeNoteAt } from '@/lib/biomeNotes';
import { gameAnimals, notableAnimals } from '@/lib/fauna';
import { foodHere } from '@/lib/food';
import { groundView, type GroundView } from '@/lib/groundScene';
import { readHabitat, readLandUse } from '@/lib/habitat';
import { hoverCardRows, placeHeadline, type CardRow, type PlaceHeadline } from '@/lib/hoverCard';
import { expansionsHere } from '@/lib/languageExpansions';
import { hasLandUse } from '@/lib/provenance';
import type { LargestSettlement } from '@/lib/rankSize';
import { gatedLandUse, WayOfLife } from '@/lib/waysOfLife';
import { groundingFacts } from '../layers/grounding';
import type { GridData } from './gridData';
import useFauna from './useFauna';
import useFood from './useFood';
import useGroundIndex from './useGroundIndex';
import useHabitatLookups from './useHabitatLookups';
import type { HoverPoint } from './useHoverPoint';
import useIceAt from './useIceAt';
import useLanguageExpansions from './useLanguageExpansions';
import useLanguages from './useLanguages';

export type PlaceInput = {
  point: HoverPoint;
  time: number;
  /** The population image year in use (nearestDataYear) and its decoded grid, if loaded. */
  year: number;
  grid: GridData | null;
  /** The settlement model's regional group here, if one is modelled. */
  region?: { people: number } | null;
  /** The biggest settlement in the block around the spot (lib/rankSize.ts). */
  largest?: LargestSettlement | null;
};

export type PlaceFacts = {
  headline: PlaceHeadline | null;
  rows: CardRow[];
  /** The imagined picture for the place, once it is known and painted, with the picture set's version. */
  picture: { view: GroundView; version: number } | null;
};

export default function usePlaceFacts({ point, time, year, grid, region = null, largest = null }: PlaceInput): PlaceFacts {
  const lookups = useHabitatLookups(true, time, hasLandUse(year) ? year : null);
  const food = useFood(true);
  const fauna = useFauna(point, time);
  const languages = useLanguages(point, time);
  const expansionData = useLanguageExpansions(true);
  const ground = useGroundIndex(true);
  const ice = useIceAt(point, time);
  return useMemo(() => {
    const { lon, lat } = point;
    const facts = grid ? groundingFacts(grid, year, lon, lat) : null;
    const habitat = lookups.step ? readHabitat(lookups.step, lon, lat) : null;
    const people = facts && { count: facts.people, source: facts.source, cellDeg: facts.cellDeg, way: facts.way };
    // Cropland and grazing only where a crop / herd animal had arrived, as the map reads the 5′ cell.
    const landUse = lookups.landUse ? gatedLandUse(readLandUse(lookups.landUse, lon, lat), lon, lat, year) : null;
    const game = fauna ? gameAnimals(fauna.species, fauna.ids) : null;
    // In HYDE years the picture waits for the people and the land use, to come in with the card's words.
    const view = hasLandUse(year) && !(landUse && people) ? null : groundView({ time, habitat, way: people?.way ?? null });
    return {
      headline: placeHeadline({ habitat, people }),
      rows: hoverCardRows({
        time,
        habitat,
        today: lookups.today ? readHabitat(lookups.today, lon, lat) : null,
        people,
        landUse,
        animals: fauna ? notableAnimals(fauna.species, fauna.ids) : null,
        climateNote: habitat?.surface === 'land' ? biomeNoteAt(lon, lat, time, habitat.biome) : null,
        languages,
        ice,
        expansions: expansionData ? expansionsHere(expansionData, lon, lat, time) : null,
        region,
        largest,
        food: food ? foodHere(food, lon, lat, time, habitat, game, facts?.way === WayOfLife.Forager) : null,
      }),
      picture: view && ground?.scenes.includes(view.scene) ? { view, version: ground.version } : null,
    };
  }, [point, time, year, grid, lookups.step, lookups.today, lookups.landUse, fauna, food, languages, ice, expansionData, ground, region, largest]);
}
