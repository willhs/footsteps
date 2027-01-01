'use client';

// The card for one spot on the map (docs/design/hud.md). Hovering shows it; a click keeps the same card open and adds a close button,
// the group clicked, the nearest dated site and "How we know this". Nothing it said while hovering goes away on the click.
import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';
import { CloseIcon } from '@/components/ui/icons';
import { approxPeople } from '@/lib/estimate';
import { groundImageUrl, type GroundView } from '@/lib/groundScene';
import { rowTitle, type CardRow } from '@/lib/hoverCard';
import usePlaceFacts, { type PlaceInput } from '../hooks/usePlaceFacts';
import EvidenceNearby from './EvidenceNearby';

/** A clicked group mark: what it stands for, not where it really was. */
export type ClickedGroup = {
  label: string;
  people: number;
  /** One group set on a spot in its cell (a town's glow is the whole cell instead). */
  placed: boolean;
};

export type OpenCard = {
  group: ClickedGroup | null;
  onClose: () => void;
  /** Opens "How we know this" for this spot. */
  onHow: () => void;
  /** Under the facts: a trial's own block. */
  extra?: ReactNode;
};

/** The card's own box inside the shared panel: the picture strip runs edge to edge, so the body pads itself. */
const SHELL = 'flex min-h-0 flex-col overflow-hidden p-0';

/**
 * The painted ground view: an imagined scene (docs/ops/ground-view.md), always tagged as such; what it was chosen from is its hover text.
 * Its strip is reserved before the picture arrives so the card does not jump; one that fails to load leaves nothing behind.
 */
function PictureStrip({
  view,
  version,
}: {
  view: GroundView;
  version: number;
}) {
  const [state, setState] = useState<{
    scene: string;
    status: 'loaded' | 'failed';
  } | null>(null);
  const status = state?.scene === view.scene ? state.status : 'loading';
  if (status === 'failed') return null;
  return (
    <div
      className="ov-place-picture relative h-[84px] shrink-0 overflow-hidden bg-white/5"
      title={`A painted guess from: ${view.basis.join(' · ')}${view.note ? `. ${view.note}` : ''}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a tiny static painting; next/image needs a server */}
      <img
        src={groundImageUrl(view.scene, version)}
        alt=""
        decoding="async"
        draggable={false}
        onLoad={() => setState({ scene: view.scene, status: 'loaded' })}
        onError={() => setState({ scene: view.scene, status: 'failed' })}
        className={`h-full w-full object-cover transition-opacity duration-150 ${status === 'loaded' ? 'opacity-100' : 'opacity-0'}`}
      />
      <span className="absolute bottom-2 right-2.5 rounded bg-black/65 px-1.5 py-0.5 text-[11px] text-white/90">
        imagined
      </span>
    </div>
  );
}

/** The place's facts, one icon and one short line each. How each is known is its hover text (a tap on a touch screen). */
export function PlaceRows({ rows }: { rows: CardRow[] }) {
  return (
    <>
      {rows.map((row) => (
        <li
          key={row.id}
          className="ov-fact"
          title={rowTitle(row)}
          data-row={row.id}
        >
          <Icon name={row.icon} className="ov-fact-icon" />
          <span>
            {row.text}
            {row.detail && (
              <span className="ov-fact-detail"> {row.detail}</span>
            )}
          </span>
        </li>
      ))}
    </>
  );
}

export default function PlaceCard({
  open = null,
  ...place
}: PlaceInput & { open?: OpenCard | null }) {
  const { headline, rows, picture } = usePlaceFacts(place);
  const group = open?.group;
  const title = group
    ? {
        text: `${group.label}, ${approxPeople(group.people)}`,
        detail: group.placed ? 'its exact spot is imagined' : headline?.detail,
      }
    : headline;
  // The title already says how many people, unless it names a group among them.
  const lines = group?.placed
    ? rows
    : rows.filter((row) => row.id !== 'people');

  const body = (
    <>
      {picture && <PictureStrip {...picture} />}
      <div
        className={`px-4 pb-3 pt-3 ${open ? 'min-h-0 overflow-y-auto overscroll-contain' : ''}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="ov-title text-[var(--ov-warm)]">
              {title?.text ?? 'Looking…'}
            </p>
            {title?.detail && <p className="ov-note">{title.detail}</p>}
          </div>
          {open && (
            <button
              type="button"
              aria-label="Close"
              title="Close"
              onClick={open.onClose}
              className="ov-icon-btn -mr-2 -mt-1 shrink-0"
            >
              <CloseIcon />
            </button>
          )}
        </div>
        <ul className="mt-2 flex flex-col gap-1.5">
          <PlaceRows rows={lines} />
          {open && (
            <EvidenceNearby
              lat={place.point.lat}
              lon={place.point.lon}
              year={Math.round(place.time)}
            />
          )}
        </ul>
        {open?.extra && <div className="mt-3">{open.extra}</div>}
        {!open && <p className="ov-note mt-2">Click to keep this open</p>}
        {open && (
          <button
            type="button"
            onClick={open.onHow}
            className="ov-how-link ov-tap"
            data-testid="how-link"
          >
            <Icon name="info" /> How we know this
          </button>
        )}
      </div>
    </>
  );

  return open ? (
    <section
      aria-label="What we know here"
      data-testid="place-card"
      tabIndex={-1}
      className={`ov-panel ov-panel-strong ${SHELL} pointer-events-auto outline-none`}
    >
      {body}
    </section>
  ) : (
    <div
      role="tooltip"
      data-testid="hover-card"
      className={`ov-panel ${SHELL} pointer-events-none`}
    >
      {body}
    </div>
  );
}
