// A finger cannot hover, so a `title=` explanation is shown on tap instead (components/ui/TouchTitles.tsx). Which element's
// title a tap asks for.

/** A tap on these already does something: their title stays a mouse tooltip. */
const ACTS_ON_TAP = 'button, a[href], input, select, textarea, label, summary';

/** The titled element a tap on `target` is about, or null: nothing titled there, or the tap is for a control. */
export function titledAt(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element) || target.closest(ACTS_ON_TAP)) return null;
  const titled = target.closest<HTMLElement>('[title]');
  return titled?.title ? titled : null;
}
