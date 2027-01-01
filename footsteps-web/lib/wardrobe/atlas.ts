import type { AtlasRecord } from '@/components/footsteps/hooks/useAnthropology';
import type { Material, Outfit, WardrobeRow } from './types';

// ---- the atlas over the table --------------------------------------------------------------------------------------
const GARMENT_RULES: [RegExp, Partial<Omit<Outfit, 'label' | 'material'>>][] = [
  [/parka|anorak/i, { top: 'long', head: 'hood' }],
  [/trouser|legging|pants/i, { bottom: 'trousers' }],
  [/toga|mantle|himation|palla|shawl|sari|draped/i, { over: 'drape' }],
  [/cloak|cape|blanket|robe of (fur|hide|skin)/i, { over: 'cloak' }],
  [/string skirt|fringed? skirt|grass skirt/i, { bottom: 'strings' }],
  [/kilt|skirt|wrap(ped)? (cloth|skirt)|sarong/i, { bottom: 'knee' }],
  [/loincloth|breechcloth|apron|loin/i, { bottom: 'loin' }],
  [/coat|caftan|kaftan|jacket/i, { top: 'long' }],
  [/dress|gown|sheath|huipil/i, { top: 'short', bottom: 'long' }],
  [/robe/i, { top: 'long', bottom: 'long' }],
  [/tunic|shirt/i, { top: 'short' }],
  [/hood/i, { head: 'hood' }],
  [/\bcap\b|\bhat\b/i, { head: 'cap' }],
];
const MATERIAL_RULES: [RegExp, Material][] = [
  [/\bfurs?\b|pelt/i, 'fur'],
  [/linen|flax|hemp|ramie/i, 'linen'],
  [/silk/i, 'silk'],
  [/cotton/i, 'cotton'],
  [/felt/i, 'felt'],
  [/wool|camelid|alpaca|llama/i, 'wool'],
  [/bark/i, 'bark'],
  [/hide|skin|leather/i, 'hide'],
  [/grass|fibre|fiber|plant|bast|reed/i, 'fibre'],
];

const named = new Map<string, readonly Material[]>();

/** Every material some words name, e.g. both of "Linen shirt under a long wool coat". Kept: every figure asks it of its label. */
export function materialsNamed(words: string): readonly Material[] {
  let found = named.get(words);
  if (!found) named.set(words, (found = MATERIAL_RULES.filter(([re]) => re.test(words)).map(([, material]) => material)));
  return found;
}

/** The atlas's garments as outfit pieces (empty when no phrase maps), and its first material the table knows. */
export function atlasPieces(garments: string[], materials: string[]): { pieces: Partial<Omit<Outfit, 'label' | 'material'>>; material: Material | null } {
  const pieces: Partial<Omit<Outfit, 'label' | 'material'>> = {};
  for (const g of garments)
    for (const [re, set] of GARMENT_RULES)
      if (re.test(g)) {
        for (const [k, v] of Object.entries(set) as [keyof typeof set, never][]) if (pieces[k] === undefined) pieces[k] = v;
        break;
      }
  let material: Material | null = null;
  for (const m of materials) {
    const hit = MATERIAL_RULES.find(([re]) => re.test(m));
    if (hit) {
      material = hit[1];
      break;
    }
  }
  return { pieces, material };
}

/** A row resting on at least one checked source, or written for other kinds of human: the atlas's model does not override it. */
export const rowIsFirm = (row: WardrobeRow) => !!row.otherHuman || row.sources.some((s) => s.status === 'checked');

/**
 * The atlas has a say when its clothing comes from a real source, or when the table's row rests only on unverified
 * reading: a modelled gap-fill does not override a checked row.
 */
export function atlasOver(outfit: Outfit, row: WardrobeRow, rec: AtlasRecord | null): Outfit {
  const c = rec?.fields.clothing;
  if (!c?.value) return outfit;
  if (c.source === 'model' && rowIsFirm(row)) return outfit;
  const { pieces, material } = atlasPieces(c.value.garments ?? [], c.value.materials ?? []);
  if (!Object.keys(pieces).length && !material) return outfit;
  const label = c.value.garments?.[0];
  return { ...outfit, ...pieces, material: material ?? outfit.material, label: label ? label[0].toUpperCase() + label.slice(1) : outfit.label };
}
