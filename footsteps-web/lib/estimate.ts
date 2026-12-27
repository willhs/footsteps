// The one rule for a number or a date on screen: how far it is rounded, how a range is written, and the words that say how sure
// we are. A figure must never look surer than its evidence. Every figure the app shows, with its source and certainty, is listed
// in docs/design/numbers-shown.md; lib/guards/rawNumbers.test.ts fails when another file words a number itself.
//
// How sure decides how it is written:
//   counted or recorded  as it is: marks on screen, a figure a source gives (`exactCount`)
//   estimated, modelled  two significant figures and a hedge: ≈, ~ or "about" (`approxPeople`, `headCount`)
//   a range              low–high, never a middle figure alone (`populationRangeLabel`)
//   a modelled date      to the nearest 100 years (`readoutYear`)
//   nothing to go on     `NO_ESTIMATE` or `NO_DATE`, never "NaN" or a made-up zero
//
// Imports constants and lib/provenance.ts only: the first load uses it, so no data and no panel words (lib/estimatePanel.ts).
import { NOW } from './constants';
import { tierAt, type Tier } from './provenance';

/** Said where there is no figure to give. */
export const NO_ESTIMATE = 'no estimate';
export const NO_DATE = 'no date';

// ---------- how sure ----------

/** How far to trust a line: sources agree closely / roughly / differ several-fold; or not a trust at all but the imagined tier
 * (lib/provenance.ts): nobody estimated it, it is drawn to look plausible. A word, never a number: it is how well the sources
 * agree, not a statistical interval. */
export type Confidence = 'fair' | 'rough' | 'very rough' | Extract<Tier, 'imagined'>;

/** How closely two estimates agree: within half again (fair), within three-fold (rough), or worse, or unknown (very rough). */
export function agreement(low: number, high: number): Confidence {
  const ratio = high / low;
  return ratio < 1.5 ? 'fair' : ratio < 3 ? 'rough' : 'very rough';
}

/** One step less sure. */
export const STEP_DOWN: Record<Confidence, Confidence> = { fair: 'rough', rough: 'very rough', 'very rough': 'very rough', imagined: 'imagined' };

/** What each trust word means, for its tooltip. */
export const CONFIDENCE_MEANING: Record<Confidence, string> = {
  fair: 'Sources agree within about a third',
  rough: 'Sources agree within about three-fold',
  'very rough': 'Sources differ more, or nobody counted',
  imagined: 'Drawn to look plausible, not estimated',
};

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  fair: 'Fair',
  rough: 'Rough',
  'very rough': 'Very rough',
  imagined: 'Illustrative',
};

// ---------- counts of people ----------

/** A count or a source's own figure, as it is, to the whole: "3,440". */
export const exactCount = (n: number) => (Number.isFinite(n) ? Math.round(n).toLocaleString('en-US') : NO_ESTIMATE);

/** No head count of the past is better than this. */
const PEOPLE_FIGURES = 2;
const twoFigures = (n: number) => Number(n.toPrecision(PEOPLE_FIGURES));
const isCount = (n: number) => Number.isFinite(n) && n >= 0;

/** An estimated number of people, to be set after a hedge: "4,300". Some but less than one is "under 1". */
export function headCount(n: number): string {
  if (!isCount(n)) return NO_ESTIMATE;
  if (n > 0 && n < 1) return 'under 1';
  return twoFigures(Math.round(n)).toLocaleString('en-US');
}

/** An estimated head count as a label: "≈ 1,800 people". */
export function approxPeople(n: number): string {
  if (!isCount(n)) return NO_ESTIMATE;
  if (n === 0) return 'No one';
  if (n < 1) return 'Under 1 person';
  const count = headCount(n);
  return `≈ ${count} ${count === '1' ? 'person' : 'people'}`;
}

/** The people not drawn, as a phrase with its verb. People, never groups: when every populated cell counted at least one group
 * (until 2026-12-25), thousands of cells of GHS-POP dust on Greenland's ice read as ~9,000 "groups" for a few thousand people
 * (research 0022). */
export function peopleNotDrawn(people: number): string {
  if (!isCount(people)) return 'an unknown number of people are';
  const n = Math.round(people);
  return n < 1 ? 'fewer than 1 person is' : n === 1 ? 'about 1 person is' : `about ${headCount(n)} people are`;
}

/** The sizes of who someone knew are rounded to this, so 165 stays 165 and 839 reads ~840. */
const KNOWN_SIZE_STEP = 5;
const toStep = (n: number, step: number) => Math.round(n / step) * step;

/** A size from the literature, hedged: "~840". */
export const roughSize = (n: number) => `~${exactCount(toStep(n, KNOWN_SIZE_STEP))}`;

/** "450,000" → "450k" for a map label; under 10,000 to the hundred. */
export function shortCount(people: number): string {
  if (!isCount(people)) return NO_ESTIMATE;
  // Each unit starts where the one below would round up into it: never "1000k".
  if (people >= 999_500) return `${(people / 1e6).toFixed(people >= 9.95e6 ? 0 : 1)}M`;
  if (people >= 9_950) return `${Math.round(people / 1e3)}k`;
  if (people >= 950) return `${(people / 1e3).toFixed(1)}k`;
  return people >= 100 ? `${toStep(people, 100)}` : headCount(people);
}

/** The map label of a modelled town: "~450k". */
export const approxShortCount = (people: number) => (isCount(people) ? `~${shortCount(people)}` : NO_ESTIMATE);

// ---------- world totals ----------

/** World total at a people-image year. Measured years have no range (low = high). */
export type PopulationRange = { low: number; central: number; high: number };

/** Two significant figures, no trailing zeros: 2.1, 10, 480. */
const sig = (n: number) => String(twoFigures(n));

/** Where each unit starts: where the one below would round up into it. Two figures round 995 up to 1000; whole millions only
 * round 999.5 up. */
const MILLION_FROM = 995_000;
const BILLION_FROM_TWO_FIGURES = 995e6;
const BILLION_FROM_WHOLE_MILLIONS = 999.5e6;

/** The unit a figure is written in, chosen so none reads "1000 thousand" or "1000 million". */
function unitFor(p: number, billionFrom: number): { unit: string; div: number } {
  if (p >= billionFrom) return { unit: 'billion', div: 1e9 };
  if (p >= MILLION_FROM) return { unit: 'million', div: 1e6 };
  if (p >= 1e3) return { unit: 'thousand', div: 1e3 };
  return { unit: '', div: 1 };
}
const withUnit = (figure: string, unit: string) => (unit ? `${figure} ${unit}` : figure);

/** A world total: "1.73 billion", "516 million", "4.6 million", "480 thousand". */
export function populationLabel(p: number): string {
  if (!isCount(p)) return NO_ESTIMATE;
  const { unit, div } = unitFor(p, BILLION_FROM_WHOLE_MILLIONS);
  if (unit === 'billion') return withUnit((p / div).toFixed(2), unit);
  if (unit === 'million') return withUnit((p / div).toFixed(p < 1e7 ? 1 : 0), unit);
  return withUnit(sig(p / div), unit);
}

/** "2.1–8.3 million" for a modelled range; `populationLabel` of the single figure when there is no range (HYDE). */
export function populationRangeLabel({ low, central, high }: PopulationRange): string {
  if (!isCount(low) || !isCount(high)) return populationLabel(central);
  if (high - low <= high * 1e-6) return populationLabel(central); // measured: no range
  const { unit, div } = unitFor(high, BILLION_FROM_TWO_FIGURES);
  const lo = sig(low / div);
  const hi = sig(high / div);
  return withUnit(lo === hi ? hi : `${lo}–${hi}`, unit);
}

/** The world's people, as the counter says them: "~516 million people". */
export function worldPeople(range: PopulationRange): string {
  const label = populationRangeLabel(range);
  return label === NO_ESTIMATE ? label : `~${label} people`;
}

// ---------- dates ----------

/** Before HYDE the people are modelled every 1,000 years, so a date to the year claims too much: it shows to this many. */
const MODELLED_READOUT_YEARS = 100;
const modelledTo = (value: number, year: number) => (tierAt(year) === 'modelled' ? toStep(value, MODELLED_READOUT_YEARS) : value);

/** The year that is shown for `time`: whole years, or to the nearest 100 where the people are modelled. */
function readoutYear(time: number): number {
  const year = Math.round(time);
  return modelledTo(year, year);
}

/** The calendar has no year zero: HYDE's data year 0 reads as 1 CE. */
const calendarYear = (y: number) => Math.abs(y) || 1;

/** "1800 CE", "3000 BCE", "10,000 BCE" (no thousands separator below 10,000). */
function eraYear(y: number): string {
  const n = calendarYear(y);
  const text = n >= 10000 ? exactCount(n) : String(n);
  return y < 0 ? `${text} BCE` : `${text} CE`;
}

/** A date on screen; a modelled year to the nearest 100. */
export const calendarLabel = (time: number) => (Number.isFinite(time) ? eraYear(readoutYear(time)) : NO_DATE);

/** A mark on a time scale, to the year: it names a place on the axis, not when something happened, and neighbouring marks
 * less than 100 years apart must not read the same. */
export const scaleYear = (year: number) => (Number.isFinite(year) ? eraYear(Math.round(year)) : NO_DATE);

export function agoLabel(time: number): string {
  if (!Number.isFinite(time)) return NO_DATE;
  const ago = exactCount(modelledTo(NOW - time, Math.round(time)));
  return `${ago} ${ago === '1' ? 'year' : 'years'} ago`;
}

/** A time as a screen reader hears it: the same years the screen shows, and "modelled" where the screen says so. */
export function spokenTime(time: number): string {
  if (!Number.isFinite(time)) return NO_DATE;
  return `${agoLabel(time)}, ${calendarLabel(time)}${tierAt(Math.round(time)) === 'modelled' ? ', modelled' : ''}`;
}

/** Dated finds, to the year the laboratory gives: "12,300–11,800 BCE" or "2100 BCE – 40 CE" across the eras; the era is said
 * once when the two share it. Year 0 is "1 CE", as `calendarLabel` has it. */
export function datedRange(from: number, to: number): string {
  if (!Number.isFinite(from) || !Number.isFinite(to)) return NO_DATE;
  const [a, b] = [Math.round(from), Math.round(to)];
  const figure = (y: number) => exactCount(calendarYear(y));
  const era = (y: number) => (y < 0 ? 'BCE' : 'CE');
  if (a === b) return `${figure(a)} ${era(a)}`;
  return era(a) === era(b) ? `${figure(a)}–${figure(b)} ${era(b)}` : `${figure(a)} ${era(a)} – ${figure(b)} ${era(b)}`;
}

/** Two years after the start of the common era, as a source gives a span: "1190-1290 CE". */
export const ceSpan = (from: number, to: number) => (from === to ? `${from} CE` : `${from}-${to} CE`);

/** The year a record was made, after its comma: "1920", or "500 BCE". */
export const recordedYear = (year: number | null) => (year === null ? '' : `, ${year < 0 ? calendarLabel(year) : year}`);

/** A baseline year a source only gives roughly: "about 1500". */
export const aboutYear = (year: number) => (Number.isFinite(year) ? `about ${Math.round(year)}` : NO_DATE);

/** A source's own age: "40,000 years ago". */
export const yearsAgo = (ago: number) => `${exactCount(ago)} years ago`;

/** Between two ages a source gives, hedged: "~67,000–50,000 years ago". */
export const yearsAgoRange = (older: number, younger: number) =>
  older === younger ? `~${yearsAgo(older)}` : `~${exactCount(older)}–${yearsAgo(younger)}`;

/** A range of ages a source only gives roughly, to the hundred, in the order given: "4,000-5,000 years ago". */
export function roughYearsAgo(from: number, to: number): string {
  const [a, b] = [from, to].map((y) => exactCount(toStep(y, 100)));
  return a === b ? `${b} years ago` : `${a}-${b} years ago`;
}

/** A window a scientific source gives in thousands of years before 1950: "3.2–1.5 ka BP". */
export function kaSpan(fromBp: number, toBp: number): string {
  const ka = (bp: number) => String(Number((bp / 1000).toFixed(1)));
  return `${ka(fromBp)}–${ka(toBp)} ka BP`;
}

/** A span of years, a setting or a gap between data years: "500 years". */
export const years = (n: number) => `${exactCount(n)} years`;

/** A person's age. Under two, in words: "about 0" reads oddly. */
export function aboutAge(age: number): string {
  if (!isCount(age)) return NO_ESTIMATE;
  return age < 1 ? 'under a year old' : age < 2 ? 'about a year old' : `about ${age}`;
}

// ---------- measures ----------

const MINUS = '−';

/** A whole distance between two points: "37 km". */
export const kilometres = (km: number) => (km > 0 && km < 0.5 ? 'under 1 km' : `${exactCount(km)} km`);
/** A width that is only about right: "~590 km". */
export const aboutKm = (km: number) => `~${kilometres(km)}`;
/** A walk in an imagined day, to 50 m, then half a kilometre, then whole ones. */
export function walkDistance(metres: number): string {
  if (metres < 950) return `${Math.max(50, toStep(metres, 50))} m`;
  const km = metres / 1000;
  return `${km < 10 ? toStep(km, 0.5) : Math.round(km)} km`;
}
/** An area in millions of km²; one too small for the digits says so instead of reading as none. */
export function millionKm2(areaKm2: number, digits: number): string {
  const millions = areaKm2 / 1e6;
  const least = 10 ** -digits;
  return millions > 0 && millions < least / 2 ? `under ${least} million km²` : `${millions.toFixed(digits)} million km²`;
}

/** A signed figure with a true minus sign, never "−0". */
export function signed(n: number, digits: number, unit: string): string {
  const r = Number(n.toFixed(digits));
  return `${r < 0 ? MINUS : r > 0 ? '+' : ''}${Math.abs(r).toFixed(digits)}${unit}`;
}
/** A temperature: "−3.4 °C". */
export const celsius = (degrees: number) => signed(degrees, 1, ' °C').replace('+', '');
/** Against today's temperature: "3.4° cooler than today". */
export function againstToday(change: number): string {
  const r = Number(change.toFixed(1));
  return r ? `${Math.abs(r).toFixed(1)}° ${r < 0 ? 'cooler' : 'warmer'} than today` : 'as warm as today';
}
/** A year's modelled rain: "1,200 mm rain". */
export const rain = (mm: number) => `${headCount(mm)} mm rain`;
/** A share from 0 to 1: "12%", or "<1%" for a trace. */
export const share = (s: number) => (s > 0 && s < 0.005 ? '<1%' : `${Math.round(s * 100)}%`);

/** The sea against today's, for the readout: "sea −120 m". */
export function seaLevelWords(metres: number): string {
  const m = Math.round(metres);
  if (m === 0) return 'sea ≈ today';
  return `sea ${m < 0 ? MINUS : '+'}${Math.abs(m)} m`;
}
/** A level with its 1σ: "-120 m ± 8 m". An error that rounds away is not certainty. */
export function metresWithError(level: number, sigma: number): string {
  const error = Math.round(sigma);
  return `${Math.round(level)} m ± ${error === 0 && sigma > 0 ? 'under 1' : error} m`;
}

/** How many households one drawn roof stands for. */
export const aboutHouseholds = (homes: number) => `about ${headCount(homes)} households`;
