// Motion a visitor can ask to go without (`prefers-reduced-motion`). It stops what only decorates: flickering fires, smoke,
// swaying trees, grazing herds, weather, water ripples, slides and glides. It does not stop what the map is telling: people walking about
// their day, and time playing when the visitor presses play.
import { STILL_SECONDS, animSeconds, stillOn } from './still';

let query: MediaQueryList | undefined;

/** Whether the visitor's system asks for less motion. Live: it follows the setting while the page is open. */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  query ??= window.matchMedia?.('(prefers-reduced-motion: reduce)');
  return query?.matches === true;
}

/** Decoration holds still: asked for, or a `?still=1` screenshot (lib/still.ts). */
export const decorationStill = () => stillOn() || prefersReducedMotion();

/** `animSeconds` for decoration: it stands at one instant while `decorationStill`. */
export const decorSeconds = (wrap: number) => (decorationStill() ? STILL_SECONDS % wrap : animSeconds(wrap));
