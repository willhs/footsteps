// The words on the map: a tag beside each person at the closest zoom ("𒀭𒈾 Anna · potter, 34") and a name over each
// village. All names are imagined. HTML over the canvas, so the browser lays out every script itself (joining, right to
// left, vowel signs), which deck.gl's glyph-by-glyph TextLayer cannot. Which labels and where: layers/personTags.ts and
// layers/mapLabels.ts.
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { WebMercatorViewport } from '@deck.gl/core';
import { animClock } from '@/lib/gait';
import { drawnGroundZ, groundVersion, subscribeGround } from '@/lib/groundHeights';
import type { NameBook } from '@/lib/nameBook';
import { personNamed } from '@/lib/nameId';
import { scriptFontStack } from '@/lib/scriptFonts';
import { solarNowMs } from '@/lib/solarClock';
import { useNameVersion } from '../hooks/useNameBook';
import { TAG_CORNER_PX, TAG_FONT_PX, TAG_PAD_PX, TAG_WEIGHT } from '../layers/labelStyle';
import { VILLAGE_LIFT_PX, chooseVillageLabels, type LabelParts, type MeasureText, type Village } from '../layers/mapLabels';
import { TAG_GAP_PX, chooseTags, groundProjector } from '../layers/personTags';
import type { Person } from '../layers/people';
import type { ViewContext } from '../hooks/viewContext';

/** How often tags follow their walkers. A walker moves ~1.4 m/s: ~4 px/s at the closest zoom, so
 * this is well under a pixel of lag. */
const UPDATE_MS = 200;
/** The overlay's own sans-serif (app/globals.css --ov-font): a small serif broke up at 12 px. */
const UI_FONT = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

/** Canvas text widths, cached: it shapes like the page does, so joined and stacked signs measure as they are drawn.
 * A script form is only here once its font is in (lib/nameBook.ts), so a cached width never changes. */
function textMeasurer(): MeasureText {
  const widths = new Map<string, number>();
  const context = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  return (text, script) => {
    const key = `${script ?? ''}|${text}`;
    let width = widths.get(key);
    if (width === undefined) {
      if (context) context.font = script ? `${TAG_FONT_PX}px ${scriptFontStack(script)}` : `${TAG_WEIGHT} ${TAG_FONT_PX}px ${UI_FONT}`;
      width = context?.measureText(text).width ?? text.length * TAG_FONT_PX * 0.6;
      widths.set(key, width);
    }
    return width;
  };
}
let measurer: MeasureText | null = null;
const measureText: MeasureText = (text, script) => (measurer ??= textMeasurer())(text, script);

const PILL: CSSProperties = {
  position: 'absolute',
  left: 0,
  top: 0,
  whiteSpace: 'nowrap',
  font: `${TAG_WEIGHT} ${TAG_FONT_PX}px/1.25 ${UI_FONT}`,
  color: 'rgb(255, 236, 200)',
  background: 'rgba(22, 16, 10, 0.75)', // dark, a little see-through, so the ground still shows round the words
  padding: `${TAG_PAD_PX[1]}px ${TAG_PAD_PX[0]}px`,
  borderRadius: TAG_CORNER_PX,
};

function Words({ parts }: { parts: LabelParts }) {
  return (
    <>
      {parts.script && (
        // Its own direction run, so a right-to-left name does not reorder the Latin line after it.
        <bdi style={{ fontFamily: scriptFontStack(parts.script.code), fontWeight: 400, marginRight: 5 }}>{parts.script.text}</bdi>
      )}
      {parts.text}
    </>
  );
}

export default function MapLabels({
  people,
  villages,
  ctx,
  year,
  book,
  personOpacity,
  villageOpacity,
  villagesOnGround,
}: {
  people: readonly Person[];
  villages: readonly Village[];
  /** Labels are projected through the drawn camera (`ctx.camera`, the lifted eye in the close-up) onto the screen (`ctx.size`; no
   * labels without it). With a routine hour (`ctx.routineEpoch`) tags follow people on their trips. With the close-up ground
   * (`ctx.onGround`) the people stand on its drawn height (lib/groundHeights.ts drawnGroundZ), so their tags must too. */
  ctx: ViewContext;
  year: number;
  /** Names; null until loaded or when turned off, and then tags read role and age only. */
  book: NameBook | null;
  personOpacity: number;
  villageOpacity: number;
  /** Village marks are drawn at sea level until the people and dwellings (on the ground) take over from them. */
  villagesOnGround: boolean;
}) {
  const { camera: view, size, routineEpoch, onGround } = ctx;
  const tagging = personOpacity > 0 && people.length > 0 && !!size;
  const [, setFrame] = useState(0);
  useEffect(() => {
    if (!tagging) return;
    const timer = setInterval(() => setFrame((f) => f + 1), UPDATE_MS);
    return () => clearInterval(timer);
  }, [tagging]);
  useSyncExternalStore(subscribeGround, groundVersion, groundVersion);
  useNameVersion(book);

  const keptTags = useRef(new Set<string>());
  const keptVillages = useRef(new Set<string>());
  const naming = villageOpacity > 0 && villages.length > 0 && !!book && !!size;
  if (!size || (!tagging && !naming)) return null;

  const { longitude, latitude, zoom, pitch = 0, bearing = 0, position: eye } = view;
  const viewport = new WebMercatorViewport({ longitude, latitude, zoom, pitch, bearing, ...size, ...(eye ? { position: eye } : {}) });
  const centre: [number, number] = [longitude, latitude];
  const projector = (raised: boolean) => groundProjector(viewport, centre, (lon, lat) => (raised ? drawnGroundZ(lon, lat) : 0));

  // Village names first: there are fewer of them, and the people's tags keep off them.
  const villageLabels = naming
    ? chooseVillageLabels({
        villages,
        project: projector(villagesOnGround),
        size,
        nameOf: (v) => book.name({ kind: 'village', home: v.home }, year),
        measureText,
        kept: keptVillages.current,
      })
    : [];
  const tags = tagging
    ? chooseTags({
        people,
        clock: animClock(),
        centre,
        size,
        project: projector(onGround),
        kept: keptTags.current,
        routine: routineEpoch === null ? undefined : { epoch: routineEpoch, ms: solarNowMs() },
        nameOf: book ? (p) => book.name(personNamed(p), year) : undefined,
        measureText,
        blocked: villageLabels.map((l) => l.box),
      })
    : [];
  // Remembered for the next pass, so labels do not wink out as others come nearer the middle. Idempotent.
  keptTags.current = new Set(tags.map((t) => t.key));
  keptVillages.current = new Set(villageLabels.map((l) => l.key));

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" data-testid="map-labels">
      <ShowScripts book={book} year={year} tags={tags.map((t) => t.person)} villages={villageLabels.map((l) => l.village)} />
      {villageLabels.map((l) => (
        <div
          key={l.key}
          data-testid="village-label"
          style={{ ...PILL, opacity: villageOpacity, transform: `translate3d(${l.x}px, ${l.y - VILLAGE_LIFT_PX}px, 0) translate(-50%, -100%)` }}
        >
          <Words parts={l.parts} />
        </div>
      ))}
      {tags.map((t) => (
        <div
          key={t.key}
          data-testid="person-tag"
          style={{
            ...PILL,
            opacity: personOpacity,
            transform: `translate3d(${t.x + TAG_GAP_PX * t.scale}px, ${t.y}px, 0) scale(${t.scale}) translate(0, -50%)`,
            transformOrigin: '0 0',
          }}
        >
          <Words parts={t.parts} />
        </div>
      ))}
    </div>
  );
}

/** Asks for the script fonts of the names on screen, and only those, after they are drawn. */
function ShowScripts({ book, year, tags, villages }: { book: NameBook | null; year: number; tags: Person[]; villages: Village[] }) {
  useEffect(() => {
    if (!book) return;
    for (const p of tags) book.show(personNamed(p), year);
    for (const v of villages) book.show({ kind: 'village', home: v.home }, year);
  });
  return null;
}
