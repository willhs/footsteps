import { flags } from '@/lib/flags';
import { OPENING } from '@/lib/constants';
export interface ViewState {
  longitude: number;
  latitude: number;
  zoom: number;
  pitch: number;
  bearing: number;
}

/**
 * Parse optional map view state from a URL query string.
 *
 * Recognized query parameters (defaults: the opening view, `OPENING` in lib/constants.ts):
 * - `lat`: latitude in degrees
 * - `lon`/`lng`: longitude in degrees
 * - `zoom`/`z`: zoom level (further out on a narrow screen)
 *
 * Any invalid or missing parameter falls back to its default value.
 *
 * @param search The query string portion of a URL (e.g. `window.location.search`).
 * @returns Initial view state derived from the query string.
 */
export default function parseInitialViewState(search?: string): ViewState {
  const narrow = typeof window !== 'undefined' && window.innerWidth < OPENING.narrowBelowPx;
  const opening = { longitude: OPENING.longitude, latitude: OPENING.latitude, zoom: narrow ? OPENING.narrowZoom : OPENING.zoom };
  try {
    const sp = flags(search);
    
    // Parse parameters only if they exist, otherwise use undefined to trigger defaults
    const latParam = sp.value('lat');
    const lonParam = sp.value('lon') || sp.value('lng');
    const zoomParam = sp.value('zoom') || sp.value('z');
    
    // Coerce to numbers, using NaN when absent so Number.isFinite checks work and types stay number
    const lat = latParam !== null ? Number(latParam) : Number.NaN;
    const lon = lonParam !== null ? Number(lonParam) : Number.NaN;
    const zoom = zoomParam !== null ? Number(zoomParam) : Number.NaN;

    return {
      longitude: Number.isFinite(lon) ? lon : opening.longitude,
      latitude: Number.isFinite(lat) ? lat : opening.latitude,
      zoom: Number.isFinite(zoom) ? zoom : opening.zoom,
      pitch: 0,
      bearing: 0,
    };
  } catch {
    // ignore parsing errors and fall back to defaults
  }

  return { ...opening, pitch: 0, bearing: 0 };
}
