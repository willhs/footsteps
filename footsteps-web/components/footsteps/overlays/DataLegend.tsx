'use client';

// The left column's legend (ways of life and what a mark is) and its "About the data" notes, and the terrain images' source note.
import { useEffect, useState } from 'react';
import ClickOrTap from '@/components/ui/ClickOrTap';
import { MODEL_NOTES_URL } from '@/lib/constants';
import { ADJUSTED_SPREAD_LABEL } from '@/lib/adjustedSpread';
import { COUNT_SOURCE, type CountSource } from '@/lib/countSource';
import { LOOKS, WayOfLife, type WayOfLifeValue } from '@/lib/waysOfLife';
import { OTHER_HUMANS_RGB } from '../hooks/useOtherHumansLayer';
import WaySign from './WaySign';

const NOTES_KEY = 'footsteps.legendNotes';
const LEGEND: WayOfLifeValue[] = [WayOfLife.Forager, WayOfLife.Farmer, WayOfLife.Herder, WayOfLife.Urban];
// The model has no land use: everyone before HYDE is drawn as a forager.
const MODELLED_LEGEND: WayOfLifeValue[] = [WayOfLife.Forager];

/** The legend's notes start folded (they took a third of a phone screen); the choice is remembered. Kept by the page, not the legend,
 * so it survives the legend giving way to a card. */
export function useLegendNotes(): [boolean, (open: boolean) => void] {
  const [notesOpen, setNotesOpenState] = useState(false);
  useEffect(() => {
    try {
      if (localStorage.getItem(NOTES_KEY) === '1') setNotesOpenState(true);
    } catch {}
  }, []);
  const setNotesOpen = (open: boolean) => {
    setNotesOpenState(open);
    try {
      localStorage.setItem(NOTES_KEY, open ? '1' : '0');
    } catch {}
  };
  return [notesOpen, setNotesOpen];
}

interface DataLegendProps {
  notes: [boolean, (open: boolean) => void];
  /** Before HYDE: the people are the model's (lib/time.ts evidenceAt). */
  modelled: boolean;
  /** The grid on screen came from the adjusted-spread image (gridData.ts): the labels follow what is drawn, not the flag. */
  adjusted: boolean;
  /** Where the year's head counts come from (lib/countSource.ts). */
  countSource: CountSource;
  /** Far out, the glow: the legend leaves out what a mark looks like close in. */
  glow: boolean;
  /** Group marks can be clicked at this zoom. */
  pickable: boolean;
  /** Close-up dwellings are in view. */
  dwellings: boolean;
  /** Other kinds of human are on the map. */
  otherHumans: boolean;
  /** The 500 m colour pyramid is drawn (`?terrain_tiles=`). */
  terrainTiles: boolean;
}

export default function DataLegend({ notes: [notesOpen, setNotesOpen], modelled, adjusted, countSource, glow: showGlowLegend, pickable, dwellings, otherHumans, terrainTiles }: DataLegendProps) {
  return (
    <div className="ov-panel shrink-0 px-3.5 py-3">
      <ul className="ov-body flex flex-wrap gap-x-4 gap-y-1">
        {(modelled ? MODELLED_LEGEND : LEGEND).map((way) => (
          <li key={way}>
            <WaySign way={way} />
            {LOOKS[way].name}
            {!showGlowLegend && way !== WayOfLife.Urban && (
              <span className="text-[var(--ov-text-3)]"> · {LOOKS[way].mark}</span>
            )}
          </li>
        ))}
        {!showGlowLegend && pickable && (
          <li className="text-[var(--ov-text-3)]">
            <ClickOrTap /> a mark to name it
          </li>
        )}
        {dwellings && (
          <li className="text-[var(--ov-text-3)]">
            Dwellings: type modelled from analogs, place imagined. <ClickOrTap mouse="Hover" /> one.
          </li>
        )}
      </ul>
      <button
        type="button"
        onClick={() => setNotesOpen(!notesOpen)}
        aria-expanded={notesOpen}
        className="ov-note ov-tap pointer-events-auto mt-1 flex items-center gap-1 text-[var(--ov-text-3)] hover:text-[var(--ov-text)] pointer-coarse:-mb-2"
        data-testid="notes-toggle"
      >
        {modelled && <strong className="mr-1 font-semibold text-[var(--ov-amber)]">Modelled, not measured.</strong>}
        {adjusted && <strong className="mr-1 font-semibold text-[var(--ov-amber)]" data-testid="spread-label">{ADJUSTED_SPREAD_LABEL}.</strong>}
        {notesOpen ? 'Hide notes ▴' : 'About the data ▾'}
      </button>
      {!notesOpen ? null : modelled ? (
        <p className="ov-note mt-1.5">
          Where foragers would live if density followed plant productivity,
          scaled to a published world total; no one has seen these people.
          The model has no land use, so all are drawn as foragers. Where
          bands sit is illustrative.{' '}
          <a href={MODEL_NOTES_URL} target="_blank" rel="noreferrer" className="pointer-events-auto underline">
            How it was made
          </a>
        </p>
      ) : (
      <p className="ov-note mt-1.5" data-testid="count-note">
        {adjusted
          ? "Head counts are HYDE's, moved within continent-scale regions toward where the climate then let people live (the Green Sahara, the dry shelves), each region keeping HYDE's total; moved people sit in ~55 km blocks. "
          : `${COUNT_SOURCE[countSource === 'model' ? 'hyde' : countSource].counts} Cells are ~10 km. `}
        {COUNT_SOURCE[countSource === 'model' ? 'hyde' : countSource].wayOfLife}{' '}
        Where its bands, villages and camps sit inside the cell is
        illustrative.
      </p>
      )}
      {otherHumans && (
        <p className="ov-note mt-1">
          <span style={{ color: `rgb(${OTHER_HUMANS_RGB.join(',')})` }}>●</span> Other kinds of human
          (Neanderthals, Denisovans, Flores, Luzon), drawn like our own people · bands of ~15; numbers and places guessed.
          {notesOpen && ' Places follow climate and habitat inside rough ranges drawn around known fossils and DNA. Ringed dots are key dated sites (point at one for the find and source); brighter ones date to around the year shown. Fainter fires east of Borneo are hinted only by Denisovan DNA in Papuans today.'}
        </p>
      )}
      {notesOpen && <TerrainNote tiles={terrainTiles} />}
    </div>
  );
}

/** The terrain images' source note, alone in a panel: the legend's place when no people are drawn (`?mode=grid`). */
export function TerrainPanel({ terrainTiles }: { terrainTiles: boolean }) {
  return (
    <div className="ov-panel shrink-0 px-3.5 py-3">
      <TerrainNote tiles={terrainTiles} />
    </div>
  );
}

/** One-line source note for the terrain images. The colour pyramid's line only when it is drawn (lib/terrainDetail.ts). */
function TerrainNote({ tiles }: { tiles: boolean }) {
  return (
    <span className="ov-note mt-1.5 block">
      Land, sea and ice reconstructed from climate and ice models (Krapp et al. 2021),
      coloured from NASA Blue Marble; the green Sahara is drawn from the literature.
      {tiles && <>Close in, the fine texture is today&apos;s ground (Blue Marble 500 m) recoloured to the era: imagined detail, not a map of then. </>}
      Relief: <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noreferrer">Mapzen / AWS Terrain Tiles</a> (modern elevation, including seabed).
      Fine surface grain is illustrative.
    </span>
  );
}
