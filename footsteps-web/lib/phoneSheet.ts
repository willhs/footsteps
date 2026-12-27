// The phone sheet (docs/ops/mobile.md): upright, an open card sits in a bottom sheet with three heights.
// The heights themselves are CSS (components/ui/PhoneSheet.css `.ov-sheet[data-snap=…]`); on its side the sheet is a full-height side
// panel and the snap does not apply. Pure rules only: which height comes next.

export type SheetSnap = 'peek' | 'half' | 'full';

/** Lowest to highest. */
const SNAPS: readonly SheetSnap[] = ['peek', 'half', 'full'];

/** A finger that moved less than this is a tap, not a drag: a little under the 44 px touch target, so a wobbly tap is still a tap. */
export const DRAG_TO_SNAP_PX = 32;

/** After the handle is let go `dy` pixels from where it was pressed (down is positive): one step that way, or none for a tap. */
export function snapAfterDrag(snap: SheetSnap, dy: number): SheetSnap {
  if (Math.abs(dy) < DRAG_TO_SNAP_PX) return snap;
  const next = SNAPS.indexOf(snap) + (dy < 0 ? 1 : -1);
  return SNAPS[Math.max(0, Math.min(SNAPS.length - 1, next))];
}

/** A tap on the handle goes up one height, and from the top back to the bottom. */
export function snapAfterTap(snap: SheetSnap): SheetSnap {
  return SNAPS[(SNAPS.indexOf(snap) + 1) % SNAPS.length];
}

/** When the open card changes: a tall one (a person) opens at half, a place shows its first lines (never shrinking a sheet already up);
 * closing gives the map back. */
export function snapForCard(snap: SheetSnap, card: 'none' | 'short' | 'tall'): SheetSnap {
  if (card === 'none') return 'peek';
  return card === 'tall' && snap === 'peek' ? 'half' : snap;
}
