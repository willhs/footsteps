'use client';

// "How we know this", from the ? of the map controls or a card's own link: what is measured, modelled and imagined on screen now
// (lib/howWeKnow.ts), then the sources behind this place and year (lib/estimatePanel.ts), then the About page.
import { useMemo } from 'react';
import { Icon } from '@/components/ui/Icon';
import { CONFIDENCE_LABEL, CONFIDENCE_MEANING, calendarLabel, exactCount } from '@/lib/estimate';
import { LINE_ICON, estimateLines, placeNotes } from '@/lib/estimatePanel';
import { formatPlace } from '@/lib/hoverCard';
import { howWeKnow, type Claim, type OnScreen } from '@/lib/howWeKnow';
import type { Tier } from '@/lib/provenance';

/** Counts and coordinates, for whoever wants them. */
const FINE_PRINT = 'font-[family-name:var(--ov-mono)] text-[11px] leading-[1.5] text-[var(--ov-text-4)]';

/** The tier's mark: solid, faint or only an outline, as sure as the claim. */
const TIER_MARK: Record<Tier, string> = {
  measured: 'bg-[var(--ov-text)]',
  modelled: 'bg-[var(--ov-text-4)]',
  imagined: 'border border-dashed border-[var(--ov-text-3)]',
};

export default function HowWeKnow({
  time,
  adjusted,
  place,
  on,
  counts,
}: {
  time: number;
  /** The people on screen are the adjusted spread (grid.adjusted). */
  adjusted: boolean;
  /** The clicked spot, else the last one pointed at, else the middle of the map. */
  place: { lon: number; lat: number };
  on: OnScreen;
  /** The fine print: how far in, and how many marks the whole map has. */
  counts: { zoom: number; marks: number; what: string };
}) {
  const year = Math.round(time);
  const claims = howWeKnow({ year, adjusted, on });
  return (
    <div data-testid="how-we-know">
      <ul className="flex flex-col gap-3">
        {claims.map((claim) => (
          <ClaimBlock key={claim.tier} claim={claim} />
        ))}
      </ul>
      <Sources year={year} adjusted={adjusted} place={place} />
      <div className="mt-3 flex items-baseline justify-between gap-3">
        {/* A new tab, so the place and year on the map are not lost. A plain link: nothing of /about loads with the map. */}
        <a
          href="/about"
          target="_blank"
          rel="noopener"
          data-testid="about-link"
          className="ov-tap inline-flex shrink-0 items-center whitespace-nowrap text-[13px] text-[var(--ov-data)] underline underline-offset-4"
        >
          All sources
        </a>
        <span className={`${FINE_PRINT} tabular-nums`} data-testid="view-counts">
          zoom {counts.zoom.toFixed(1)} · {exactCount(counts.marks)}{' '}
          {counts.what}
        </span>
      </div>
    </div>
  );
}

function ClaimBlock({ claim }: { claim: Claim }) {
  return (
    <li className="flex gap-2.5" data-testid={`claim-${claim.tier}`}>
      <span
        aria-hidden="true"
        className={`mt-[5px] h-2.5 w-2.5 shrink-0 rounded-full ${TIER_MARK[claim.tier]}`}
      />
      <div className="min-w-0">
        <h3 className="text-[13px] font-semibold leading-snug text-[var(--ov-text)]">
          {claim.title}
        </h3>
        <p className="ov-body leading-snug">{claim.says}</p>
        <details>
          <summary className="ov-more ov-tap">More</summary>
          <ul className="ov-note mt-1 flex flex-col gap-1.5">
            {claim.more.map(({ text, link }) => (
              <li key={text}>
                {text}
                {link && (
                  <>
                    {' '}
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noreferrer"
                      className="underline"
                    >
                      {link.text}
                    </a>
                  </>
                )}
              </li>
            ))}
          </ul>
        </details>
      </div>
    </li>
  );
}

/** Where the numbers for one place and year come from: a source and one trust word a line; open a line for its method. */
function Sources({
  year,
  adjusted,
  place: { lon, lat },
}: {
  year: number;
  adjusted: boolean;
  place: { lon: number; lat: number };
}) {
  const lines = useMemo(
    () => estimateLines({ time: year, adjusted }),
    [year, adjusted],
  );
  const notes = useMemo(
    () => placeNotes({ time: year, lon, lat }),
    [year, lon, lat],
  );
  return (
    <details
      className="mt-3 border-t border-[var(--ov-divider)] pt-2"
      data-testid="estimate-panel"
    >
      <summary className="ov-more ov-tap !text-[13px] !text-[var(--ov-text-2)]">
        Sources for this place and year
      </summary>
      <p className={`${FINE_PRINT} mt-1`}>
        {calendarLabel(year)} · {formatPlace(lon, lat)}
      </p>
      <ul className="mt-1 flex flex-col gap-0.5">
        {lines.map((l) => (
          <li key={l.id} data-testid={`estimate-${l.id}`}>
            <details>
              <summary className="ov-tap flex cursor-pointer list-none items-baseline gap-2 rounded-sm py-0.5 text-[12px] leading-snug text-[var(--ov-text)] hover:bg-white/5 pointer-coarse:items-center [&::-webkit-details-marker]:hidden">
                <Icon
                  name={LINE_ICON[l.id]}
                  className="w-4 shrink-0 text-center"
                />
                <span className="min-w-0 flex-1">
                  {l.shapes}{' '}
                  <span className="text-[11px] text-[var(--ov-text-4)]">
                    {l.cite}
                  </span>
                </span>
                <span
                  className="shrink-0 text-[11px] italic text-[var(--ov-text-3)]"
                  title={CONFIDENCE_MEANING[l.confidence]}
                >
                  {CONFIDENCE_LABEL[l.confidence]}
                </span>
              </summary>
              <p className="mb-1 ml-6 text-[11px] leading-snug text-[var(--ov-text-3)]">
                {l.method}{' '}
                <span className="text-[var(--ov-text-4)]">{l.why}</span>
                <span className="mt-0.5 block text-[var(--ov-text-4)]">
                  {l.source}
                </span>
              </p>
            </details>
          </li>
        ))}
      </ul>
      {notes.length > 0 && (
        <ul
          className="mt-2 flex flex-col gap-1 border-t border-[var(--ov-divider)] pt-2"
          data-testid="estimate-notes"
        >
          {notes.map((n) => (
            <li
              key={n.text}
              className="flex gap-2 text-[11px] leading-snug text-[var(--ov-text-3)]"
              title={n.source}
            >
              <Icon name="place" className="w-4 shrink-0 text-center" />
              <span>{n.text}</span>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
