// The close-up's features, in draw order (layers/close3d/tileFeature.ts): what stands or lies on each ground tile. The ground is drawn
// first; then the rivers on it, the trees (their shadows first), the fields (the ground again with its washes, then the draped shapes) and
// the dwellings (yards, shadows, roofs, hearths). A new feature is a TileFeature added here, where its place in the order is chosen.
import type { DwellingLook } from '@/lib/dwellingLook';
import type { TreeClearing } from '@/lib/trees';
import type { Shelter } from '../shelters';
import { landFeature, type LandSet } from './landFeature';
import { riverFeature } from './riverFeature';
import { shelterFeature } from './shelterFeature';
import { treeFeature } from './treeFeature';
import type { TileFeature } from './tileFeature';

export type CloseUpFeatureOptions = {
  /** Present-day rivers (`?rivers=0` off). */
  rivers: boolean;
  /** Biome trees (`?trees=0` off), and the clearings round the homes in view. */
  trees: boolean;
  clearings?: readonly TreeClearing[];
  /** Fields, gardens and paths round the groups in view (`?fields=0` off). */
  land?: LandSet | null;
  /** Dwellings to stand on the ground (`?shelters=0` off), and `?dwellings=` preview options. */
  shelters?: readonly Shelter[];
  dwellingLook?: DwellingLook;
};

export function closeUpFeatures({ rivers, trees, clearings, land = null, shelters = [], dwellingLook }: CloseUpFeatureOptions): TileFeature[] {
  const out: TileFeature[] = [];
  if (rivers) out.push(riverFeature() as TileFeature);
  if (trees) out.push(treeFeature(clearings) as TileFeature);
  if (land) out.push(landFeature(land) as TileFeature);
  if (shelters.length) out.push(shelterFeature(shelters, dwellingLook) as TileFeature);
  return out;
}
