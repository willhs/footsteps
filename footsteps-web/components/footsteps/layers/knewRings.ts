// The two "who they knew" rings on the map (`?knew=1`, lib/whoTheyKnew.ts): drawn only while a forager band or one of its
// people is selected, as thin, faint lines, so the map is unchanged until you ask. A ring is a distance, not a border:
// no fill, no label on the map; the card names each ring.
import { ScatterplotLayer } from '@deck.gl/layers';
import { ringsToDraw, type WhoTheyKnew } from '@/lib/whoTheyKnew';

/** Neutral, not warm: people are the only warm colour (vision.md). Alpha out of 255. */
const RING_RGB = [226, 232, 240] as const;
const GATHERING_ALPHA = 150;
const WIDER_ALPHA = 80;
const RING_LINE_PX = 1.25;
const METRES_PER_KM = 1000;

export function knewRingsLayer(knew: WhoTheyKnew | null) {
  if (!knew) return null;
  return new ScatterplotLayer({
    id: 'who-they-knew',
    data: ringsToDraw(knew),
    getPosition: () => [knew.lon, knew.lat],
    getRadius: (ring: WhoTheyKnew['rings'][number]) => ring.km * METRES_PER_KM,
    radiusUnits: 'meters',
    filled: false,
    stroked: true,
    getLineColor: (ring: WhoTheyKnew['rings'][number]) => [...RING_RGB, ring.level === 'gathering' ? GATHERING_ALPHA : WIDER_ALPHA],
    lineWidthUnits: 'pixels',
    getLineWidth: RING_LINE_PX,
    pickable: false,
    // Over the close-up ground, like the people (layers/PeopleLayer.ts).
    parameters: { depthCompare: 'always', depthWriteEnabled: false },
  });
}
