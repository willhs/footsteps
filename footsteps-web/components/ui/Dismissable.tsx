'use client';

// What a card or panel that opens owes a keyboard: focus goes into it, Escape puts away the one opened last, and focus goes
// back to what opened it. Render <Dismissable> beside it while it is open; it draws nothing.
import { useEffect, useRef, useState } from 'react';

/** The open cards and panels, the last opened on top: Escape is for that one only. */
const stack: (() => void)[] = [];
const onEscape = (e: KeyboardEvent) => {
  if (e.key === 'Escape') stack[stack.length - 1]?.();
};

/** What had the focus, to give it back to. The test id finds it again if it was redrawn meanwhile. */
function focused(): { element: HTMLElement; testId: string | undefined } | null {
  const element = typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null);
  return element && element !== document.body ? { element, testId: element.dataset.testid } : null;
}

export default function Dismissable({
  onClose,
  box,
  at = '',
}: {
  onClose: () => void;
  /** What takes the focus. Give it `tabIndex={-1}` and `outline-none` if it is not a control. */
  box: () => HTMLElement | null | undefined;
  /** Changes when something else opens in the same place: the focus goes into that too. */
  at?: string;
}) {
  const close = useRef(onClose);
  close.current = onClose;
  const find = useRef(box);
  find.current = box;
  // Read while rendering: what opened this may leave the page in the same update (the featured person's card does).
  const [first] = useState(focused);
  const opener = useRef(first);

  useEffect(() => {
    const layer = () => close.current();
    if (!stack.length) window.addEventListener('keydown', onEscape);
    stack.push(layer);
    return () => {
      stack.splice(stack.indexOf(layer), 1);
      if (!stack.length) window.removeEventListener('keydown', onEscape);
      // Only if the focus went with the card: a visitor who has moved to something else is left there.
      const back = opener.current;
      if (!back || focused()) return;
      const element = back.element.isConnected ? back.element : back.testId ? document.querySelector<HTMLElement>(`[data-testid="${back.testId}"]`) : null;
      element?.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const target = find.current();
    const now = focused();
    if (!target || (now && target.contains(now.element))) return;
    if (now) opener.current = now;
    target.focus({ preventScroll: true });
  }, [at]);

  return null;
}
