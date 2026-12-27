import { useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { calendarLabel, datedRange, kilometres, years } from '@/lib/estimate';
import {
  DEFAULT_HALF_WINDOW_YEARS,
  DEFAULT_RADIUS_KM,
  loadEvidence,
  nearbySites,
  referenceUrl,
  type EvidenceDoc,
  type NearbySite,
} from '@/lib/evidence';

/** The dated sites near a clicked place and time, as one line of its card: the nearest, and the rest with their sources when asked.
 * Loads its file when mounted; says nothing until it has. */
export default function EvidenceNearby({
  lat,
  lon,
  year,
}: {
  lat: number;
  lon: number;
  year: number;
}) {
  const [doc, setDoc] = useState<EvidenceDoc | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let live = true;
    loadEvidence().then(
      (d) => live && setDoc(d),
      (error) => console.warn('[evidence] failed to load', error),
    );
    return () => {
      live = false;
    };
  }, []);

  const sites = useMemo(
    () => (doc ? nearbySites(doc, lat, lon, year) : []),
    [doc, lat, lon, year],
  );
  if (!doc) return null;

  const nearest = sites[0];
  return (
    <li data-row="site" data-testid="sites-line">
      <div className="ov-fact">
        <Icon name="fact-site" className="ov-fact-icon" />
        {nearest ? (
          <span className="min-w-0 flex-1">
            {nearest.name}{' '}
            <span className="ov-fact-detail">
              dated site, {kilometres(nearest.distanceKm)}
            </span>{' '}
            <button
              type="button"
              className="ov-fact-more"
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
            >
              {open
                ? 'less'
                : sites.length > 1
                  ? `+${sites.length - 1} more`
                  : 'source'}
            </button>
          </span>
        ) : (
          <span
            className="ov-fact-detail"
            title={`None within ${kilometres(DEFAULT_RADIUS_KM)} and ${years(DEFAULT_HALF_WINDOW_YEARS)} of this date. That reflects where archaeologists have dated things, not whether people were here.`}
          >
            No dated sites nearby
          </span>
        )}
      </div>
      {open && nearest && <SiteList doc={doc} sites={sites} year={year} />}
    </li>
  );
}

function SiteList({
  doc,
  sites,
  year,
}: {
  doc: EvidenceDoc;
  sites: NearbySite[];
  year: number;
}) {
  return (
    <div className="ml-7 mt-2">
      <ul className="flex flex-col gap-2">
        {sites.map((s) => (
          <li key={s.id} className="ov-note">
            <p className="text-[var(--ov-text-2)]">
              {s.name} · {kilometres(s.distanceKm)}
            </p>
            <p className="tabular-nums">
              {datedRange(s.fromYear, s.toYear)} · {s.dates}{' '}
              {s.dates === 1 ? 'date' : 'dates'} · {s.method}
              {s.uncertainCarbon ? ' · marine or reservoir-uncertain' : ''}
            </p>
            {s.reference && <Reference text={s.reference} />}
          </li>
        ))}
      </ul>
      <p className="ov-note mt-2 text-[var(--ov-text-4)]">
        {doc.meta.dataset}, {doc.meta.licence.split(';')[0]}. Radiocarbon-dated
        sites within {kilometres(DEFAULT_RADIUS_KM)}, dated within{' '}
        {years(DEFAULT_HALF_WINDOW_YEARS)} of {calendarLabel(year)}. More
        dates mean more research, not more people.
      </p>
    </div>
  );
}

function Reference({ text }: { text: string }) {
  const url = referenceUrl(text);
  if (!url) return <p>{text}</p>;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="underline">
      {text}
    </a>
  );
}
