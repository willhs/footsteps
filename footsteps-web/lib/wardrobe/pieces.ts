// Which meshes draw an outfit (overlays/avatarScene.ts loads them).
import type { Bottom, Head, Outfit, Over, Top } from './types';

/** Garment pieces the build makes, by slot value: the file stem is `piece_<name>_<body>`. */
export const PIECE_FILES: Record<`top:${Top}` | `bottom:${Bottom}` | `over:${Over}` | `head:${Head}`, string | null> = {
  'top:none': null,
  'top:vest': 'vest',
  'top:short': 'shortsleeve',
  'top:long': 'longsleeve',
  'bottom:none': null,
  'bottom:loin': 'loin',
  'bottom:short': 'skirt_short',
  'bottom:knee': 'skirt_knee',
  'bottom:long': 'skirt_long',
  'bottom:strings': 'strings',
  'bottom:trousers': 'trousers',
  'over:none': null,
  'over:cape': 'cape',
  'over:cloak': 'cloak',
  'over:drape': 'drape',
  'head:none': null,
  'head:hood': 'hood',
  'head:cap': null, // a cone built in the viewer
  'head:headcloth': null, // the bun hair mesh in the cloth colour
};

/** The piece files an outfit needs (no body suffix). A long-sleeved top over trousers is a coat or parka: it gets tails. */
export function pieceFiles(o: Outfit): string[] {
  const slots = [`top:${o.top}`, `bottom:${o.bottom}`, `over:${o.over}`, `head:${o.head}`] as const;
  const files = slots.map((k) => PIECE_FILES[k]).filter((x): x is string => !!x);
  if (o.top === 'long' && o.bottom === 'trousers') files.push('skirt_short');
  return files;
}
