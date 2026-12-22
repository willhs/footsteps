'use client';

import { flags } from '@/lib/flags';

import React, { useEffect, useRef, useState } from 'react';
import { populationRangeAt, populationRangeLabel } from '@/lib/time';
import { tierAt } from '@/lib/provenance';
import { formatPopulation, formatYear } from '@/lib/format';
import { sunTimeLabel } from '@/lib/sunTime';
import { Icon } from '@/components/ui/Icon';
import { ZOOM } from '../hooks/peopleView';
import { close3dNote } from '@/lib/close3dNote';
import usePublishHeight from '../hooks/usePublishHeight';

interface Props {
  dotCount: number;
  /** What `dotCount` counts: the year's groups (or cells) over the whole map, not just the view. */
  countLabel?: string;
  totalPopulation: number;
  viewState: { zoom: number; longitude?: number; latitude?: number };
  now: Date;
  year: number; // Current year being rendered
  close3d?: boolean; // the tilted 3D close-up is on screen
  names?: boolean; // imagined names are on the map (tags or village names)
  /** `?pastwater=1`: what the past-water scenarios say at this date and mode (lib/pastWater.ts `pastWaterNote`); null when the flag is off. */
  pastWater?: { label: string; title: string } | null;
  /** `?ice=1`: the ice epoch drawn at this date and what the groups did (lib/iceSheets.ts `iceNote`); null when the flag is off. */
  ice?: { label: string; title: string } | null;
  /** `?spread=1`: whether the climate-adjusted spread is drawn at this date and mode (lib/adjustedSpread.ts `spreadNote`); null when the flag is off. */
  spread?: { label: string; title: string } | null;
}

/** Close in, the map runs on today's clock: the time of day where you are looking. */
function SunTime({ lon, lat, now }: { lon: number; lat?: number; now: Date }) {
  return (
    <div
      className="ov-note ov-tip mt-1"
      data-testid="sun-time"
      title="Local sun time right now at the centre of the map (a sundial's reading, within ~15 minutes). Close in, people move in real time."
    >
      <Icon name="sun-clock" /> {sunTimeLabel(lon, now, lat)}, local sun time
    </div>
  );
}

// Delay before committing non-zero metric updates, and longer hold before dropping to zero during transitions.
const POSITIVE_DEBOUNCE_MS = 120;
const ZERO_GUARD_MS = 500;
const YEAR_FLASH_MS = 180;
const METRIC_FLASH_MS = 120;

/** Hold the previous positive count across rapid updates and brief zero transitions. */
function useDebouncedPositive(value: number): number {
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    const delay = value > 0 ? POSITIVE_DEBOUNCE_MS : ZERO_GUARD_MS;
    const target = value > 0 ? value : 0;
    const timer = window.setTimeout(() => setDisplay(target), delay);
    return () => window.clearTimeout(timer);
  }, [value]);
  return display;
}

/** Briefly flag a value change for the CSS highlight transition. */
function useFlash(value: number, durationMs: number): boolean {
  const [flashing, setFlashing] = useState(false);
  useEffect(() => {
    setFlashing(true);
    const timer = window.setTimeout(() => setFlashing(false), durationMs);
    return () => window.clearTimeout(timer);
  }, [value, durationMs]);
  return flashing;
}

function SupportingText({
  dotCount,
  countLabel = 'Groups, whole map',
  totalPopulation,
  viewState,
  year,
  close3d = false,
  pastWater = null,
  ice = null,
  spread = null,
  names = false,
  now,
}: Props) {
  // The left column (hover card, notes, legend) starts below this panel, whose height changes with its lines.
  const panelRef = useRef<HTMLDivElement | null>(null);
  usePublishHeight(panelRef, '--ov-stats-h');
  // Small screens only (globals.css): the notes and counts are folded until asked for, as they took 44% of a phone screen.
  const [moreOpen, setMoreOpen] = useState(false);
  const [note, setNote] = useState(() => close3dNote({}));
  useEffect(() => {
    const f = flags();
    setNote(
      close3dNote({
        ground: f.enabled('ground'),
        weather: f.enabled('weather'),
        trees: f.enabled('trees'),
        sky: f.enabled('sky'),
        fields: f.enabled('fields'),
        rivers: f.enabled('rivers'),
        herds: f.enabled('herds'),
        wild: f.enabled('wild'),
      }),
    );
  }, []);

  const displayPopulation = useDebouncedPositive(totalPopulation);
  const displayDotCount = useDebouncedPositive(dotCount);
  const yearFlash = useFlash(year, YEAR_FLASH_MS);
  const popFlash = useFlash(displayPopulation, METRIC_FLASH_MS);
  const dotsFlash = useFlash(displayDotCount, METRIC_FLASH_MS);

  // Before HYDE the total is the model's range, never a single figure.
  const modelled = tierAt(year) === 'modelled';
  return (
    <div
      ref={panelRef}
      className="ov-panel ov-stats absolute z-30 px-3.5 py-3 sm:px-4"
      style={{ top: 'var(--ov-top)', left: 'var(--ov-left)' }}
    >
      {/* Current year */}
      <div
        className={`text-[15px] font-medium leading-tight text-[var(--ov-text-2)] tabular-nums year-text metric-value ${yearFlash ? 'metric-flash' : ''}`}
        aria-live="polite"
      >
        {formatYear(year)}
      </div>

      {/* Population: the headline number */}
      <div className="mt-0.5 whitespace-nowrap text-[22px] font-semibold leading-tight tracking-tight text-[var(--ov-text)] tabular-nums sm:text-2xl">
        <span className={`metric-value ${popFlash ? 'metric-flash' : ''}`}>
          {modelled
            ? `~${populationRangeLabel(populationRangeAt(year))}`
            : formatPopulation(displayPopulation)}
        </span>
      </div>
      {modelled && (
        <div
          className="ov-note ov-tip mt-0.5"
          title="A model, not data: low to high world total from the literature. Where people sit follows plant productivity, climate and when people arrived."
        >
          modelled, not measured
        </div>
      )}

      {viewState.zoom >= ZOOM.groups && viewState.longitude !== undefined && (
        <SunTime lon={viewState.longitude} lat={viewState.latitude} now={now} />
      )}
      <button
        type="button"
        onClick={() => setMoreOpen((open) => !open)}
        aria-expanded={moreOpen}
        data-testid="stats-more-toggle"
        className="ov-stats-toggle ov-note ov-tap pointer-events-auto -mb-2 text-[var(--ov-text-3)]"
      >
        {moreOpen ? 'Less ▴' : 'About this view ▾'}
      </button>
      <div className="ov-stats-more" data-open={moreOpen}>
        {spread && (
          <div className="ov-note ov-tip mt-0.5" data-testid="spread-note" title={spread.title}>
            {spread.label}
          </div>
        )}
        {pastWater && (
          <div className="ov-note ov-tip mt-0.5" data-testid="pastwater-note" title={pastWater.title}>
            {pastWater.label}
          </div>
        )}
        {ice && (
          <div className="ov-note ov-tip mt-0.5" data-testid="ice-note" title={ice.title}>
            {ice.label}
          </div>
        )}
        {names && (
          <div
            className="ov-note ov-tip mt-0.5"
            data-testid="names-note"
            title="Every name on the map is made up, from the sounds of a language of that place and time. Where a script is shown it was in use there then; the spelling is ours. Click a person for details."
          >
            Names imagined
          </div>
        )}
        {close3d && (
          <div
            className="ov-note ov-tip mt-0.5"
            data-testid="close3d-note"
            title={note.title}
          >
            {note.label}
          </div>
        )}

        {/* Technical details: secondary */}
        <div className="ov-debug mt-2.5 space-y-0.5 border-t border-[var(--ov-divider)] pt-2 tabular-nums">
          <div>
            Zoom {viewState.zoom.toFixed(1)}x
          </div>
          <div>
            {countLabel}{' '}
            <span className={`metric-value ${dotsFlash ? 'metric-flash' : ''}`}>
              {displayDotCount.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default React.memo(SupportingText);
