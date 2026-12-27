'use client';

// The phone layout of an open card (`?sheet=0` turns it off; docs/ops/mobile.md): upright, a short bottom sheet over the time bar with a
// handle to tap or drag between peek, half and full; on its side, a side panel. app/globals.css decides which by the screen,
// and draws neither on a larger one (the wrappers are `display: contents` there).
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { snapAfterDrag, snapAfterTap, snapForCard, DRAG_TO_SNAP_PX, type SheetSnap } from '@/lib/phoneSheet';

export default function PhoneSheet({
  on,
  card,
  tall = false,
  children,
}: {
  /** Off: the children as they are. */
  on: boolean;
  /** Which card is open (any string that changes with it), or null. */
  card: string | null;
  /** The card needs more than its first lines: open it at half height. */
  tall?: boolean;
  children: ReactNode;
}) {
  const [snap, setSnap] = useState<SheetSnap>('peek');
  const body = useRef<HTMLDivElement>(null);
  const pressedAt = useRef<number | null>(null);
  // A drag ends in a click on the handle too; that click must not move the sheet again.
  const dragged = useRef(false);

  useEffect(() => {
    setSnap((s) => snapForCard(s, card === null ? 'none' : tall ? 'tall' : 'short'));
    if (body.current) body.current.scrollTop = 0;
  }, [card, tall]);

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pressedAt.current = e.clientY;
    dragged.current = false;
  };
  const onPointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    if (pressedAt.current === null) return;
    const dy = e.clientY - pressedAt.current;
    pressedAt.current = null;
    if (Math.abs(dy) < DRAG_TO_SNAP_PX) return;
    dragged.current = true;
    setSnap((s) => snapAfterDrag(s, dy));
  };
  const onClick = () => {
    if (!dragged.current) setSnap(snapAfterTap);
    dragged.current = false;
  };

  if (!on) return <>{children}</>;
  return (
    <div className="ov-sheet" data-snap={snap} data-testid="phone-sheet">
      <button
        type="button"
        className="ov-sheet-handle"
        aria-label={`Details panel, ${snap}: tap or drag to resize`}
        data-testid="sheet-handle"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (pressedAt.current = null)}
        onClick={onClick}
      >
        <span aria-hidden="true" />
      </button>
      <div ref={body} className="ov-sheet-body">
        {children}
      </div>
    </div>
  );
}
