// "Units of life": the groups people lived in, as the map draws them.
// A cell's way of life (lib/waysOfLife.ts, read from HYDE land use) picks the
// kind of group: foragers live in bands, farmers in villages, herders in
// camps, and the densest cells stay one glowing cell (towns and cities). The
// settlement model (settlementUnits.ts) counts, sizes and places them.
import { LOOKS, WayOfLife, type WayOfLifeValue, type WayWord } from '@/lib/waysOfLife';

export const BAND_SIZE = 30; // people in a band
// Residential forager groups are roughly 15–50 people (Pearce 2014, Table 1):
// https://pmc.ncbi.nlm.nih.gov/articles/PMC4157217/
export const MIN_GROUP_PEOPLE = 15;
export const VILLAGE_SIZE = 300; // people in a village
export const CAMP_SIZE = 60; // people in a herding camp: a handful of households

export const UnitKind = { Band: 0, Village: 1, Glow: 2, Camp: 3 } as const;
export type UnitKindValue = (typeof UnitKind)[keyof typeof UnitKind];

/** Which group a way of life lives in. */
export const KIND_OF_WAY: Record<WayOfLifeValue, UnitKindValue> = {
  [WayOfLife.Forager]: UnitKind.Band,
  [WayOfLife.Farmer]: UnitKind.Village,
  [WayOfLife.Herder]: UnitKind.Camp,
  [WayOfLife.Urban]: UnitKind.Glow,
};
/** The way of life a kind of group stands for (the inverse of KIND_OF_WAY). */
export const WAY_OF_KIND: Record<UnitKindValue, WayOfLifeValue> = {
  [UnitKind.Band]: WayOfLife.Forager,
  [UnitKind.Village]: WayOfLife.Farmer,
  [UnitKind.Camp]: WayOfLife.Herder,
  [UnitKind.Glow]: WayOfLife.Urban,
};
/** That way of life in one word (`LOOKS`), as the wardrobe and the daily routine key their tables; a kind not known forages. */
export const wayWord = (kind: number): WayWord => LOOKS[WAY_OF_KIND[kind as UnitKindValue] ?? WayOfLife.Forager].word;

export type Units = {
  length: number;
  positions: Float32Array; // lon, lat
  people: Float32Array; // people this unit stands for
  kind: Uint8Array; // UnitKind
  ids: Uint32Array; // cell * 32 + kind slot + ordinal; sorted for decoded grids
  counts: [bands: number, villages: number, glows: number, camps: number];
  /** Experiment only: relative residential movement; zero is semi-settled. */
  mobility?: Float32Array;
  /** Settlement model only: index of the analog society the group was drawn from, in the dwelling table (lib/dwellings.ts). */
  society?: Uint16Array;
  /** `?pastwater=1` only: groups the settlement model could not place because the modelled lake covers every spot of their cell. They are not
   * drawn and not counted in `length`, but their people are still in the year's totals (`GridData.total`); never silently dropped. */
  unresolved?: { groups: number; people: number; ice?: { groups: number; people: number }; water?: { groups: number; people: number } };
};

/** People in a typical group of a kind, when nothing better is known of the place. */
export function groupSize(kind: UnitKindValue) {
  return kind === UnitKind.Village ? VILLAGE_SIZE : kind === UnitKind.Camp ? CAMP_SIZE : BAND_SIZE;
}
