// The words on the map (person tags, village names): what a label is made of, how wide it is and which fit. Pure; the
// drawing is overlays/MapLabels.tsx. Labels are HTML over the map, not a deck.gl TextLayer, which lays out one glyph at a
// time: Arabic and Hebrew came out unjoined and backwards, and Indic vowel signs in the wrong place.
import type { ScriptForm, ShownName } from '@/lib/nameBook';
import { nameId } from '@/lib/nameId';
import { TAG_PAD_PX } from './labelStyle';

/** A label's parts: the name in its script (when it can be drawn) before the Latin-letter line. */
export type LabelParts = { script: ScriptForm | null; text: string };

/** "𒀭𒈾 Anna · potter, 34". Without a name, the detail alone; without a script form, "Anna · potter, 34". */
export const labelParts = (name: ShownName | null, detail?: string): LabelParts => ({
  script: name?.script ?? null,
  text: [name?.roman, detail].filter(Boolean).join(' · '),
});

/** Width in pixels of a label's words at full size. `measureText` is told which script's font (null: the UI's). */
export type MeasureText = (text: string, script: ScriptForm['code'] | null) => number;
/** Space between the script form and the Latin letters, pixels. */
export const SCRIPT_GAP_PX = 5;

export const labelWidth = ({ script, text }: LabelParts, measureText: MeasureText) =>
  (script ? measureText(script.text, script.code) + SCRIPT_GAP_PX : 0) + measureText(text, null);

export type Box = { x0: number; y0: number; x1: number; y1: number };
export const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
export const clear = (box: Box, placed: readonly Box[]) => !placed.some((other) => overlaps(other, box));

/** A place on screen: x, y in pixels, and `scale`, how big a mark drawn there is next to one at the view centre (a tilted
 * view draws far things smaller; 1 everywhere on a flat map). */
export type Projected = { x: number; y: number; scale: number };
export type Project = (lonLat: [number, number]) => Projected;

// ---------- village names ----------

/** Village names fade in over this zoom range: below it the marks are too close together to say which is named. */
export const VILLAGE_ZOOM = { from: 9.5, full: 10 } as const;
/** Few enough that the marks under them still read as the data: 40 covered a farmed plain in words. */
export const MAX_VILLAGE_LABELS = 24;
/** How far above the village's spot its name sits, pixels. */
export const VILLAGE_LIFT_PX = 10;
const VILLAGE_ROOM_PX = 8; // empty space kept round each village name
const LABEL_HEIGHT_PX = 20; // a label with its padding, at TAG_FONT_PX
const SMALLEST_PX = 24; // no name is narrower: a spot this crowded is skipped before its name is worked out

export const villageVisibility = (zoom: number) =>
  Math.min(1, Math.max(0, (zoom - VILLAGE_ZOOM.from) / (VILLAGE_ZOOM.full - VILLAGE_ZOOM.from)));

export type Village = {
  /** The village's own spot: who it is (lib/nameBook.ts). */
  home: [number, number];
  /** Where it is drawn now. */
  position: [number, number];
};

export type VillageLabel = Projected & { key: string; village: Village; parts: LabelParts; box: Box };

/** The village names to show: those nearest the view centre that fit, the ones shown last time first. */
export function chooseVillageLabels({
  villages,
  project,
  size,
  nameOf,
  measureText,
  kept = new Set<string>(),
  max = MAX_VILLAGE_LABELS,
}: {
  villages: readonly Village[];
  project: Project;
  size: { width: number; height: number };
  nameOf: (village: Village) => ShownName;
  measureText: MeasureText;
  kept?: ReadonlySet<string>;
  max?: number;
}): VillageLabel[] {
  const candidates: (Projected & { key: string; village: Village; rank: number })[] = [];
  for (const village of villages) {
    const at = project(village.position);
    if (at.x < 0 || at.y < 0 || at.x > size.width || at.y > size.height) continue;
    const key = nameId({ kind: 'village', home: village.home });
    const fromCentre = Math.hypot(at.x - size.width / 2, at.y - size.height / 2);
    candidates.push({ ...at, key, village, rank: fromCentre - (kept.has(key) ? 1e6 : 0) });
  }
  candidates.sort((a, b) => a.rank - b.rank);
  const boxFor = (at: Projected, width: number): Box => ({
    x0: at.x - width / 2 - TAG_PAD_PX[0] - VILLAGE_ROOM_PX,
    x1: at.x + width / 2 + TAG_PAD_PX[0] + VILLAGE_ROOM_PX,
    y0: at.y - VILLAGE_LIFT_PX - LABEL_HEIGHT_PX - VILLAGE_ROOM_PX,
    y1: at.y - VILLAGE_LIFT_PX + VILLAGE_ROOM_PX,
  });
  const out: VillageLabel[] = [];
  for (const { rank: _, ...c } of candidates) {
    if (out.length >= max) break;
    const placed = out.map((label) => label.box);
    if (!clear(boxFor(c, SMALLEST_PX), placed)) continue;
    const parts = labelParts(nameOf(c.village));
    const box = boxFor(c, labelWidth(parts, measureText));
    if (clear(box, placed)) out.push({ ...c, parts, box });
  }
  return out;
}
