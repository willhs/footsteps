import type { HabitatCell } from './habitat';
import { arrivalsAround } from './waysOfLife';

export type FoodItem = { name: string; confidence: 'low' | 'medium' | 'high'; checked: boolean };
export type FoodData = {
  version: number;
  eras: number[];
  taxa: { id: string; name: string; kind: 'crop' | 'animal' }[];
  cells: Record<string, Record<string, [number, FoodItem['confidence'], boolean]>>;
  biomes: Record<string, { plants: string[]; animals: string[]; plant_weight: string }>;
};

/** Crops that went with a staple rather than being one: Mesoamerica's squash and beans grew among the maize (milpa), pulses
 * beside the cereals. They follow the staples in `cropsAround`'s order. */
const SIDE_CROPS = new Set(['squash', 'common_bean', 'ne_pulses', 'soybean', 'sugarcane']);

/** Ids of the crops around a place (its 5° cell) by a HYDE-era time, staples first; empty before HYDE or with none. Staples are the
 * crops grown there longest (earliest era in the cell), then side crops; ties keep the table's order. In table order Old World crops
 * led everywhere they had reached, so central Mexico at 1600 grew wheat and barley before maize. The close-up fields (`?fields=1`)
 * colour their plots by these, favouring the first. */
export function cropsAround(data: FoodData, lon: number, lat: number, time: number): string[] {
  return arrivalsAround(data, lon, lat, time)
    .filter((a) => a.kind === 'crop')
    .sort((a, b) => Number(SIDE_CROPS.has(a.id)) - Number(SIDE_CROPS.has(b.id)) || a.since - b.since)
    .map((a) => a.id);
}

/** Possible availability, not calorie shares or evidence of farming at this spot. Domesticates are listed longest-established
 * first (earliest era in the cell, then the table's order), so maize leads in central Mexico after wheat and sheep arrive.
 * `game`: large prey modelled here then (lib/fauna.ts `gameAnimals`); where given, foragers' animal staples are these, not the biome's.
 * `foraging`: the people here forage (the way of life), so they get the wild staples even where farmers nearby had crops. */
export function foodHere(
  data: FoodData, lon: number, lat: number, time: number, habitat: HabitatCell | null, game?: string[] | null, foraging = false,
): FoodItem[] {
  if (habitat?.surface !== 'land' || !Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lat) > 90) return [];
  const available = foraging ? [] : arrivalsAround(data, lon, lat, time).sort((a, b) => a.since - b.since);
  const crops = available.filter((a) => a.kind === 'crop');
  const animals = available.filter((a) => a.kind === 'animal');
  const selected = [...crops.slice(0, 2), ...animals.slice(0, 2), ...crops.slice(2), ...animals.slice(2)].slice(0, 4);
  if (selected.length) return selected.map(({ name, confidence, checked }) => ({ name, confidence, checked }));
  const biomeDiet = habitat.biome ? data.biomes[habitat.biome] : null;
  if (!biomeDiet) return [];
  const diet = game && game.length ? { ...biomeDiet, animals: game } : biomeDiet;
  const staples = diet.plant_weight === 'low' || diet.plant_weight === 'none'
    ? [...diet.animals.slice(0, 2), ...diet.plants, ...diet.animals.slice(2)]
    : [...diet.plants.slice(0, 2), ...diet.animals, ...diet.plants.slice(2)];
  return [...new Set(staples)].slice(0, 4).map((name) => ({ name, confidence: 'low', checked: false }));
}
