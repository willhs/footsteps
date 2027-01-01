import {
  NO_DATE,
  NO_ESTIMATE,
  aboutAge,
  agoLabel,
  agreement,
  approxPeople,
  approxShortCount,
  calendarLabel,
  celsius,
  datedRange,
  exactCount,
  headCount,
  kilometres,
  metresWithError,
  millionKm2,
  peopleNotDrawn,
  populationLabel,
  populationRangeLabel,
  scaleYear,
  seaLevelWords,
  shortCount,
  signed,
  worldPeople,
  yearsAgoRange,
} from './estimate';
import { HYDE_MIN } from './provenance';
import { populationRangeAt } from './time';

describe('tiny populations are never rounded up to a person, or down to none', () => {
  it.each([
    [0, 'No one', '0'],
    [0.04, 'Under 1 person', 'under 1'],
    [0.7, 'Under 1 person', 'under 1'],
    [1, '≈ 1 person', '1'],
    [1.4, '≈ 1 person', '1'],
    [31, '≈ 31 people', '31'],
    [4321, '≈ 4,300 people', '4,300'],
  ])('%p people: "%s", "%s"', (n, label, count) => {
    expect(approxPeople(n)).toBe(label);
    expect(headCount(n)).toBe(count);
  });

  it('says so in a sentence, with its verb', () => {
    expect(peopleNotDrawn(0.4)).toBe('fewer than 1 person is');
    expect(peopleNotDrawn(1.2)).toBe('about 1 person is');
    expect(peopleNotDrawn(2679)).toBe('about 2,700 people are');
  });

  it('keeps a small town on the map label, and no unit that reads "1000 k"', () => {
    expect([0.5, 40, 480, 960, 9_960, 450_000, 999_600, 1.2e7].map(shortCount)).toEqual(['under 1', '40', '500', '1.0k', '10k', '450k', '1.0M', '12M']);
    expect(approxShortCount(450_000)).toBe('~450k');
  });

  it('does not write a small world total as a fraction of a thousand, or a large one as "1000 million"', () => {
    expect([0, 480, 480_000, 999_600, 4.59e6, 516.03e6, 999.7e6, 1.73031e9].map(populationLabel)).toEqual([
      '0', '480', '480 thousand', '1.0 million', '4.6 million', '516 million', '1.00 billion', '1.73 billion',
    ]);
    // Two figures round 995 thousand up to the next unit; a figure to the whole million does not.
    expect([994_999, 995_000, 999_000, 996e6].map(populationLabel)).toEqual(['990 thousand', '1.0 million', '1.0 million', '996 million']);
    expect(populationRangeLabel({ low: 2.9e5, central: 5e5, high: 999_000 })).toBe('0.29–1 million');
    expect(populationRangeLabel({ low: 5e8, central: 7e8, high: 997e6 })).toBe('0.5–1 billion');
  });
});

describe('ranges', () => {
  it('words a range for the counter, and a single figure for measured years', () => {
    expect(populationRangeLabel({ low: 2.1e6, central: 3.7e6, high: 8.3e6 })).toBe('2.1–8.3 million');
    expect(populationRangeLabel({ low: 1.02e6, central: 2e6, high: 2.96e6 })).toBe('1–3 million');
    expect(populationRangeLabel({ low: 1.0e5, central: 2.0e5, high: 4.0e5 })).toBe('100–400 thousand');
    expect(worldPeople(populationRangeAt(1500))).toBe('~516 million people');
    expect(worldPeople(populationRangeAt(HYDE_MIN))).toBe('~4.6 million people');
  });

  it('keeps both ends of a range that starts at nobody', () => {
    expect(populationRangeLabel({ low: 0, central: 1e6, high: 3e6 })).toBe('0–3 million');
    expect(populationRangeLabel({ low: 0, central: 0, high: 0 })).toBe('0');
  });

  it('writes signed figures either side of zero with a true minus, and never "−0"', () => {
    expect([-2.34, -0.04, 0, 0.04, 2.34].map((n) => signed(n, 1, ' °C'))).toEqual(['−2.3 °C', '0.0 °C', '0.0 °C', '0.0 °C', '+2.3 °C']);
    expect([-0.04, -12, 12].map(celsius)).toEqual(['0.0 °C', '−12.0 °C', '12.0 °C']);
    expect([-120.4, -0.3, 2].map(seaLevelWords)).toEqual(['sea −120 m', 'sea ≈ today', 'sea +2 m']);
    expect(metresWithError(-120.4, 8.2)).toBe('-120 m ± 8 m');
    expect(metresWithError(-6, 0.2)).toBe('-6 m ± under 1 m'); // an error that rounds away is not certainty
  });

  it('names both eras of a span that crosses into the common era, and one of a span that does not', () => {
    expect(datedRange(-10350, -9850)).toBe('10,350–9,850 BCE');
    expect(datedRange(-40, 100)).toBe('40 BCE – 100 CE');
    expect(datedRange(-50, 0)).toBe('50 BCE – 1 CE'); // the calendar has no year 0, as on the time bar
    expect(datedRange(-0.3, 0.3)).toBe('1 CE');
    expect(yearsAgoRange(67_000, 50_000)).toBe('~67,000–50,000 years ago');
    expect(yearsAgoRange(50_000, 50_000)).toBe('~50,000 years ago');
  });
});

describe('very old dates show no finer than the model', () => {
  it('is to the year where the people are measured, and to the nearest 100 where they are modelled', () => {
    expect(calendarLabel(-19835)).toBe('19,800 BCE');
    expect(agoLabel(-19835)).toBe('21,900 years ago');
    expect(calendarLabel(-3214.4)).toBe('3214 BCE');
    expect(agoLabel(-3214)).toBe('5,239 years ago');
    expect(calendarLabel(-99999)).toBe('100,000 BCE');
    expect(agoLabel(-100000)).toBe('102,000 years ago');
    expect([calendarLabel(-10000), calendarLabel(-10001), calendarLabel(-10051)]).toEqual(['10,000 BCE', '10,000 BCE', '10,100 BCE']);
  });

  it('marks a time scale to the year, so ticks 50 years apart differ', () => {
    expect([-10550, -10500].map(scaleYear)).toEqual(['10,550 BCE', '10,500 BCE']);
  });

  it('has no minus zero', () => {
    expect([calendarLabel(-0.3), calendarLabel(0), calendarLabel(1800)]).toEqual(['1 CE', '1 CE', '1800 CE']);
  });
});

describe('no data is said, never drawn as a number', () => {
  it.each([NaN, Infinity, -1])('%p people', (n) => {
    for (const word of [headCount, approxPeople, populationLabel, shortCount, approxShortCount, aboutAge]) expect(word(n)).toBe(NO_ESTIMATE);
    expect(worldPeople({ low: n, central: n, high: n })).toBe(NO_ESTIMATE);
    expect(peopleNotDrawn(n)).toBe('an unknown number of people are');
  });

  it('dates and counts', () => {
    expect([calendarLabel(NaN), agoLabel(NaN), datedRange(NaN, 100)]).toEqual([NO_DATE, NO_DATE, NO_DATE]);
    expect(exactCount(NaN)).toBe(NO_ESTIMATE);
  });
});

it('says how small a measure is before it reads as none', () => {
  expect([kilometres(0), kilometres(0.2), kilometres(37.4), kilometres(1500)]).toEqual(['0 km', 'under 1 km', '37 km', '1,500 km']);
  expect([millionKm2(0, 2), millionKm2(1000, 2), millionKm2(2_130_000, 2)]).toEqual(['0.00 million km²', 'under 0.01 million km²', '2.13 million km²']);
  expect([aboutAge(0), aboutAge(1), aboutAge(34)]).toEqual(['under a year old', 'about a year old', 'about 34']);
});

it('trusts a figure by how far its estimates differ, and not at all when they cannot be compared', () => {
  expect([agreement(100, 120), agreement(100, 250), agreement(100, 1000), agreement(0, 100), agreement(NaN, 1)]).toEqual([
    'fair', 'rough', 'very rough', 'very rough', 'very rough',
  ]);
});
