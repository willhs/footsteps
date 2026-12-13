import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { WebMercatorViewport, type LayersList } from '@deck.gl/core';
import { TextLayer } from '@deck.gl/layers';
import { animClock } from '@/lib/gait';
import { drawnGroundZ, groundVersion, subscribeGround } from '@/lib/groundHeights';
import { solarNowMs } from '@/lib/solarClock';
import type { Person } from '../layers/people';
import type { ViewContext } from './viewContext';
import { TAG_CORNER_PX, TAG_FONT_PX, TAG_GAP_PX, TAG_PAD_PX, chooseTags, groundProjector, tagSizeFix, tagVisibility, type Tag } from '../layers/personTags';


/** How often tags follow their walkers. A walker moves ~1.4 m/s: ~4 px/s at the closest zoom, so
 * this is well under a pixel of lag. Only positions are rewritten; the text is laid out once. */
const UPDATE_MS = 200;
// Roles are lowercase words; ages are digits. A fixed set means the glyph atlas is built once.
/** Dark, a little see-through, so the ground still shows round the words. */
const TAG_PILL_RGBA: [number, number, number, number] = [22, 16, 10, 190];
const CHARACTERS = "abcdefghijklmnopqrstuvwxyz0123456789,- '";

/** Name tags for the people at the closest zoom (see layers/personTags.ts). Empty and idle (no
 * timer) until the zoom is near enough. `peopleOpacity` is the people layers' own fade. */
export default function usePersonTags({
  people,
  ctx,
  enabled,
  peopleOpacity,
}: {
  people: readonly Person[];
  /** Tags are projected through the drawn camera (`ctx.camera`, the lifted eye in the close-up) onto the screen. With a routine
   * hour they follow people on their trips. With the close-up ground (`ctx.onGround`) the people stand on its drawn height
   * (lib/groundHeights.ts drawnGroundZ), so their tags must too: at z = 0 under raised ground a tag was drawn off to the side of its
   * person (toward the view centre) and, zoomed in, so far below the camera that it was judged too small and dropped. */
  ctx: ViewContext;
  enabled: boolean;
  peopleOpacity: number;
}): LayersList {
  const { camera: view, size, routineEpoch, onGround } = ctx;
  const opacity = enabled ? tagVisibility(view.zoom) * peopleOpacity : 0;
  const active = opacity > 0 && people.length > 0 && !!size;

  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setFrame((f) => f + 1), UPDATE_MS);
    return () => clearInterval(timer);
  }, [active]);

  const shown = useRef<Tag[]>([]);
  const { longitude, latitude, zoom, pitch = 0, bearing = 0, position: eye } = view;
  const groundVer = useSyncExternalStore(subscribeGround, groundVersion, groundVersion);
  const zAt = (lon: number, lat: number) => (onGround ? drawnGroundZ(lon, lat) : 0);
  const width = size?.width ?? 0;
  const height = size?.height ?? 0;
  const tags = useMemo(() => {
    if (!active) {
      shown.current = [];
      return shown.current;
    }
    const viewport = new WebMercatorViewport({ longitude, latitude, zoom, pitch, bearing, width, height, ...(eye ? { position: eye } : {}) });
    const next = chooseTags({
      people,
      clock: animClock(),
      centre: [longitude, latitude],
      size: { width, height },
      project: groundProjector(viewport, [longitude, latitude], zAt),
      kept: new Set(shown.current.map((t) => t.person.id)),
      routine: routineEpoch === null ? undefined : { epoch: routineEpoch, ms: solarNowMs() },
    });
    // Same people as last time: keep the objects (so the layer keeps its text) and move them.
    const prev = shown.current;
    if (next.length === prev.length && next.every((t, i) => t.person === prev[i].person)) {
      next.forEach((t, i) => (prev[i].position = t.position));
    } else {
      shown.current = next;
    }
    return shown.current;
    // `frame` is the clock tick: it is what re-runs this as the walkers move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, people, longitude, latitude, zoom, pitch, bearing, eye?.[2], width, height, frame, routineEpoch, onGround, groundVer]);

  // How much smaller than asked deck.gl draws a pixel size at the view centre (tagSizeFix): the tags are drawn that much larger.
  const sizeFix = useMemo(() => {
    if (!active) return 1;
    const base = { longitude, latitude, zoom, pitch, bearing, width, height };
    const viewport = new WebMercatorViewport({ ...base, ...(eye ? { position: eye } : {}) });
    return tagSizeFix(viewport, new WebMercatorViewport(base), [longitude, latitude], zAt(longitude, latitude));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, longitude, latitude, zoom, pitch, bearing, eye?.[2], width, height, onGround, groundVer]);
  const grow = 1 / sizeFix;

  return useMemo(
    () =>
      active
        ? [
            new TextLayer<Tag>({
              id: 'person-tags',
              data: tags,
              getPosition: (t) => [t.position[0], t.position[1], zAt(t.position[0], t.position[1])],
              getText: (t) => t.text,
              getSize: TAG_FONT_PX * grow,
              getColor: [255, 236, 200, 255],
              getPixelOffset: [TAG_GAP_PX * grow, 0],
              getTextAnchor: 'start',
              getAlignmentBaseline: 'center',
              characterSet: CHARACTERS,
              // The overlay's own sans-serif (app/globals.css --ov-font): a small serif broke up at 12 px.
              fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
              fontWeight: 600,
              background: true,
              getBackgroundColor: TAG_PILL_RGBA,
              backgroundPadding: [TAG_PAD_PX[0] * grow, TAG_PAD_PX[1] * grow],
              backgroundBorderRadius: TAG_CORNER_PX * grow,
              fontSettings: { sdf: true, fontSize: 64, buffer: 8 },
              opacity,
              pickable: false,
              // Like the prints: drawn over the raised ground of the close-up 3D view.
              parameters: { depthCompare: 'always', depthWriteEnabled: false },
              updateTriggers: { getPosition: [frame, onGround, groundVer], getSize: [grow], getPixelOffset: [grow] },
            }),
          ]
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [active, tags, opacity, frame, onGround, groundVer, grow],
  );
}
