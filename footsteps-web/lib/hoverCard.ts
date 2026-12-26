// What the hover card says for one spot at one year, and where it sits. Pure: the hook
// gathers the inputs (cursor position, decoded lookups, the people grid), this decides the
// words. Every row carries the kind of claim it is (docs/philosophy/vision.md).
import { climateChange, type HabitatCell, type LandUse } from './habitat';
import { seaLevelLabel } from './climate';
import { WayOfLife, type WayOfLifeValue } from './waysOfLife';
import type { BiomeNote } from './biomeNotes';
import type { FoodItem } from './food';
import { SOURCE_TIER, type Source, type Tier } from './provenance';
import type { LargestSettlement } from './rankSize';
import type { IconName } from './icons';
import { LANGUAGES_FROM, languageLine, type LanguageBlock } from './languages';
import { EXPANSIONS_FLOOR_YEAR, expansionLine, type ExpansionRow } from './languageExpansions';

export type CardRow = {
  id: 'habitat' | 'ice' | 'climate' | 'climate-note' | 'people' | 'region' | 'largest' | 'animals' | 'food' | 'languages' | 'spread';
  icon: IconName;
  text: string;
  /** A few quieter words after the text. */
  detail?: string;
  /** What the line is and how it is known, shown on hover (or a tap). */
  more?: string;
  /** Measured = counted or observed; modelled = reconstructed by a model; imagined = drawn to look plausible. (No row is imagined yet.) */
  evidence: Tier;
};

/** The card's title: how many people, living how, over what area. */
export type PlaceHeadline = { text: string; detail?: string };

export type HoverCardInput = {
  time: number;
  /** null while the lookup is loading or failed to load. */
  habitat: HabitatCell | null;
  /** Up to four notable large animals (lib/fauna.ts); null while loading, empty when none are modelled here. */
  animals?: string[] | null;
  food?: FoodItem[] | null;
  /** Glottolog's languages for the cell (lib/languages.ts); shown only from LANGUAGES_FROM, whatever the caller passes. */
  languages?: LanguageBlock | null;
  /** `?langs=deep` only: cited expansions spreading in this cell by this year (lib/languageExpansions.ts); never before 5 ka. */
  expansions?: ExpansionRow[] | null;
  /** The same cell at 0 BP, for "vs today". */
  today: HabitatCell | null;
  /** Head counts from the decoded population grid; null while it loads. `source`: whose counts they are (lib/provenance.ts).
   * `way`: the cell's way of life as the map draws it (lib/waysOfLife.ts), so the card, its picture and the marks agree; null only where no
   * one lives. */
  people: { count: number; source: Source; cellDeg: number; way: WayOfLifeValue | null } | null;
  /** HYDE land use for the same cell, only for HYDE years. */
  landUse: LandUse | null;
  /** `?settlements=1` only: the modelled regional group this cell belongs to (lib/regionalGroup.ts), people in it. */
  region?: { people: number } | null;
  /** `?ice=1` only: the dated ice sheet under the point (lib/iceSheets.ts `iceHoverRow`), or null off the ice. */
  ice?: { text: string; detail: string } | null;
  /** A known bias of the climate or biome model at this point and year (lib/biomeNotes.ts): the Green Sahara, the prairie, the mammoth steppe. */
  climateNote?: BiomeNote | null;
  /** `?settlements=1` only: the biggest settlement in the ~590 km block (lib/rankSize.ts), or null where the model says nothing. */
  largest?: LargestSettlement | null;
};

/** How the headline says it: "≈ 2,200 people, farming". */
const LIVING: Record<WayOfLifeValue, string> = {
  [WayOfLife.Forager]: 'foraging',
  [WayOfLife.Farmer]: 'farming',
  [WayOfLife.Herder]: 'herding',
  [WayOfLife.Urban]: 'in a town or city',
};

const MINUS = '−';
const signed = (n: number, digits: number, unit: string) => {
  const r = Number(n.toFixed(digits));
  return `${r < 0 ? MINUS : r > 0 ? '+' : ''}${Math.abs(r).toFixed(digits)}${unit}`;
};
const twoFigures = (n: number) => Number(n.toPrecision(2)).toLocaleString('en-US');
/** "≈ 1,800 people": two figures, since no count of the past is better than that. */
export const approxPeople = (n: number) => {
  const people = Math.max(1, Math.round(n));
  return people === 1 ? '≈ 1 person' : `≈ ${twoFigures(people)} people`;
};
const share = (s: number) => (s > 0 && s < 0.005 ? '<1%' : `${Math.round(s * 100)}%`);

function boundText(b: LargestSettlement['bound']): string {
  if (b.kind === 'city') return b.capped ? `capped at ${b.name}, the biggest known city within 1,500 km (${twoFigures(b.people)})` : 'bounded by the block\'s farming people';
  if (b.kind === 'ceiling') return 'capped at 5,000: no known city within 1,500 km then';
  return 'bounded by the block\'s farming people';
}

export function formatPlace(lon: number, lat: number): string {
  return `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'} ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? 'E' : 'W'}`;
}

/** The smallest share of cropland or grazing worth a word on the card. */
const SHARE_WORTH_SAYING = 0.01;

function habitatRow(time: number, h: HabitatCell, use: LandUse | null): CardRow {
  const text = h.surface === 'sea' ? 'Open sea' : h.surface === 'ice' ? 'Land ice' : (h.biome ?? 'Land');
  const used = use
    ? [use.crop >= SHARE_WORTH_SAYING && `${share(use.crop)} cropland`, use.grazing >= SHARE_WORTH_SAYING && `${share(use.grazing)} grazing`].filter(Boolean)
    : [];
  return {
    id: 'habitat',
    icon: 'fact-land',
    text,
    detail: used.join(', ') || undefined,
    more: `The land then, from a vegetation model; ${use ? `HYDE land use: ${share(use.crop)} cropland, ${share(use.grazing)} grazing; ` : ''}global ${seaLevelLabel(time)}`,
    evidence: 'modelled',
  };
}

function climateRow(h: HabitatCell, today: HabitatCell | null): CardRow | null {
  if (h.tempC === null && h.precipMm === null) return null;
  const parts = [
    h.tempC !== null ? `${h.tempC.toFixed(1).replace('-', MINUS)} °C` : null,
    h.precipMm !== null ? `${twoFigures(h.precipMm)} mm rain` : null,
  ].filter(Boolean);
  const change = climateChange(h, today);
  const dT = change?.tempC != null ? Number(change.tempC.toFixed(1)) : null;
  const dP = change?.precipPct != null ? Math.round(change.precipPct) : null;
  const delta = [
    dT !== null ? signed(dT, 1, ' °C') : null,
    dP !== null ? `rain ${signed(dP, 0, '%')}` : null,
  ].filter(Boolean);
  return {
    id: 'climate',
    icon: 'fact-climate',
    text: parts.join(', '),
    detail: dT === null ? undefined : dT ? `${Math.abs(dT).toFixed(1)}° ${dT < 0 ? 'cooler' : 'warmer'} than today` : 'as warm as today',
    more: `Average over a year${delta.length ? `; against today ${delta.join(', ')}` : ''}`,
    evidence: 'modelled',
  };
}

/** What the people row says for an empty cell, by whose counts they are. */
const NO_ONE: Record<Source, string> = {
  model: 'No one modelled',
  hyde: 'No one counted',
  adjusted: 'No one in the adjusted spread',
  blend: 'No one counted',
  ghs: 'No one counted',
};

/** How wide the square the people are counted in is, km: a HYDE or GHS-POP cell, or a block of the model. */
const squareKm = (cellDeg: number) => (cellDeg <= 0.1 ? 10 : 55);

const countWords = (count: number, source: Source) =>
  count <= 0 ? NO_ONE[source] : count < 1 ? 'Under 1 person' : approxPeople(count);

function peopleRow(p: NonNullable<HoverCardInput['people']>): CardRow {
  const { label, note } = PEOPLE_FROM[p.source];
  return {
    id: 'people',
    icon: 'fact-people',
    text: countWords(p.count, p.source),
    detail: `in a ~${squareKm(p.cellDeg)} km square`,
    more: `${label}${note}`,
    evidence: SOURCE_TIER[p.source],
  };
}

/** Whose counts, for the people line's hover text. The adjusted spread is a model on HYDE's (lib/adjustedSpread.ts), and says so. */
const PEOPLE_FROM: Record<Source, { label: string; note: string }> = {
  model: { label: 'Footsteps’ own model', note: ': no one has counted these people' },
  hyde: { label: 'HYDE 3.5', note: '' },
  adjusted: { label: 'Adjusted spread', note: ' (modelled on HYDE)' },
  blend: { label: 'A rough blend of HYDE and GHS-POP', note: '' },
  ghs: { label: 'GHS-POP', note: '' },
};

/** The card's title for a place: its people and how they lived, or what is there when no one is. Null until anything is known. */
export function placeHeadline(i: Pick<HoverCardInput, 'habitat' | 'people'>): PlaceHeadline | null {
  if (i.habitat?.surface === 'sea' && (i.people?.count ?? 0) <= 0) return { text: 'Open sea' };
  if (!i.people) return null;
  const { count, source, cellDeg, way } = i.people;
  const living = count > 0 && way !== null ? `, ${LIVING[way]}` : '';
  const tier = SOURCE_TIER[source] === 'modelled' ? ' · modelled' : '';
  return { text: `${countWords(count, source)}${living}`, detail: `in a ~${squareKm(cellDeg)} km square${tier}` };
}

/** HYDE's land use, only where it counted people living here (the adjusted spread keeps HYDE's land use). Null before HYDE and
 * where no one lives. */
function settledUse(i: Pick<HoverCardInput, 'people' | 'landUse'>): LandUse | null {
  return i.people && i.people.source !== 'model' && i.people.count > 0 ? i.landUse : null;
}

/** The card's lines under its title, one fact each, people first. */
export function hoverCardRows(i: HoverCardInput): CardRow[] {
  const rows: CardRow[] = [];
  // Open sea with no one in it says nothing about people.
  const emptySea = i.habitat?.surface === 'sea' && (i.people?.count ?? 0) <= 0;
  if (i.people && !emptySea) rows.push(peopleRow(i.people));
  if (i.habitat) {
    rows.push(habitatRow(i.time, i.habitat, settledUse(i)));
    if (i.ice) rows.push({ id: 'ice', icon: 'fact-ice', text: i.ice.text, more: i.ice.detail, evidence: 'modelled' });
    const c = climateRow(i.habitat, i.today);
    if (c) rows.push(c);
    if (i.climateNote && i.habitat.surface === 'land') {
      rows.push({ id: 'climate-note', icon: i.climateNote.icon, text: i.climateNote.text, more: i.climateNote.detail, evidence: 'modelled' });
    }
  }
  if (i.largest) {
    const l = i.largest;
    rows.push({
      id: 'largest',
      icon: 'fact-settlement',
      text: l.city ? `${l.city} ≈ ${twoFigures(l.people)}` : `Largest settlement ≈ ${twoFigures(l.people)}`,
      detail: `in ~${l.blockKm} km`,
      more: l.city
        ? 'The largest settlement around here: a named city, its population estimated'
        : `The largest settlement around here, from a tail of bigger and smaller villages, exponent ${l.exponent} assumed (imagined); ${boundText(l.bound)}`,
      evidence: 'modelled',
    });
  }
  if (i.region) {
    rows.push({
      id: 'region',
      icon: 'fact-region',
      text: `Regional group ≈ ${twoFigures(i.region.people)} people`,
      more: 'The bands or villages that met and married; its edge is imagined',
      evidence: 'modelled',
    });
  }
  const onLand = i.habitat?.surface === 'land';
  if (i.animals?.length && onLand) {
    rows.push({ id: 'animals', icon: 'fact-animals', text: sentence(i.animals.map(plainName)), more: `Large animals here, by natural range: ${i.animals.join(', ')}`, evidence: 'modelled' });
  }
  if (i.food?.length && onLand) {
    const food = i.food.slice(0, MAX_FOODS);
    rows.push({
      id: 'food',
      icon: 'fact-food',
      text: sentence(food.map((f) => plainName(f.name))),
      more: `Possible foods, a 5° model and not a measured diet: ${food.map((f) => `${f.name} (${f.confidence}${f.checked ? ', checked' : ', not verified'})`).join('; ')}`,
      evidence: 'modelled',
    });
  }
  if (i.languages && i.time >= LANGUAGES_FROM) {
    // A recorded baseline, not a measurement for this year: no family colours, nothing before it.
    const { text, detail } = languageLine(i.languages);
    rows.push({ id: 'languages', icon: 'fact-language', text, more: detail, evidence: 'measured' });
  }
  if (i.expansions?.length && i.time >= EXPANSIONS_FLOOR_YEAR && onLand) {
    // Cited spreads drawn as hand-made 5° areas: modelled, even where the date is a written record.
    const { text, detail } = expansionLine(i.expansions);
    rows.push({ id: 'spread', icon: 'fact-language', text, more: detail, evidence: 'modelled' });
  }
  return rows;
}

/** The most foods named on the card. */
const MAX_FOODS = 4;

/** Peoples and places inside animal and plant names keep their capital. */
const PLACE_WORDS = /\b(african|american|asian|asiatic|australian|european|eurasian|indian|irish|siberian|tasmanian)\b/g;
const capital = (word: string) => word.replace(/^./, (c) => c.toUpperCase());
/** "Wheat, barley, goats" */
const sentence = (names: string[]) => capital(names.join(', ').replace(PLACE_WORDS, capital));
/** "Wheat (einkorn, emmer, then durum)" as "wheat": the kinds are in the row's hover text. */
const plainName = (name: string) => name.replace(/ *\([^)]*\)/g, '').toLowerCase();

/** A line's hover text: what it is, and which kind of claim. */
export const rowTitle = (row: CardRow) => [row.more, row.evidence].filter(Boolean).join(' · ');

/** The two viewport calls `lonLatAt` needs (deck.gl's `Viewport` has both). */
export type PixelViewport = {
  unproject(xy: [number, number]): number[];
  project(lonLat: [number, number]): number[];
};

/**
 * The lon/lat under a container pixel, or null when the pixel is not on the map. Off the edge of
 * the globe deck.gl still returns a coordinate (clamped to the limb), so check it projects back
 * to the same pixel: it does on the map and does not in space.
 */
export function lonLatAt(viewport: PixelViewport | undefined, x: number, y: number): [number, number] | null {
  if (!viewport) return null;
  const [lon, lat] = viewport.unproject([x, y]);
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lat) > 90) return null;
  const [px, py] = viewport.project([lon, lat]);
  return Math.hypot(px - x, py - y) <= 2 ? [lon, lat] : null;
}
