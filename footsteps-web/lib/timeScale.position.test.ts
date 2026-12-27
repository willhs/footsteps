import { calendarLabel, scaleYear, spokenTime } from './estimate';
import { TIME_MAX, TIME_MIN } from './time';
import { MOMENTS } from './moments';
import {
  BAR_SCALE,
  OVERVIEW_SCALE,
  dragMove,
  dragStart,
  keyTime,
  momentNear,
  parseYear,
  pressAt,
  sliderAria,
  stepBy,
} from './timeScale';

const EVERY_YEAR = Array.from({ length: TIME_MAX - TIME_MIN + 1 }, (_, i) => TIME_MIN + i);
const [toba, outOfAfrica, sahul] = MOMENTS;

describe.each([
  ['the bar', BAR_SCALE],
  ["the old navigator's overview", OVERVIEW_SCALE],
])('position and year on %s', (_name, scale) => {
  it('lands on the same year after a position and back, for every year of the range', () => {
    const missed = EVERY_YEAR.filter((y) => Math.round(scale.timeAt(scale.posAt(y))) !== y);
    expect(missed).toEqual([]);
  });

  it('puts the ends at 0 and 1, and holds anything past them there', () => {
    expect(scale.posAt(TIME_MIN)).toBeCloseTo(0, 9);
    expect(scale.posAt(TIME_MAX)).toBeCloseTo(1, 9);
    expect(scale.posAt(TIME_MIN - 5000)).toBeCloseTo(0, 9);
    expect(scale.posAt(TIME_MAX + 5000)).toBeCloseTo(1, 9);
    expect(scale.timeAt(-0.4)).toBeCloseTo(TIME_MIN, 6);
    expect(scale.timeAt(1.4)).toBe(TIME_MAX);
    expect(scale.yearAt(1.05)).toBeGreaterThan(TIME_MAX); // the navigator's window reaches past the end
  });
});

describe('year labels', () => {
  it('has no year zero: the data year 0 reads 1 CE, between 1 BCE and 1 CE', () => {
    expect([-1, 0, 1].map(calendarLabel)).toEqual(['1 BCE', '1 CE', '1 CE']);
    expect(calendarLabel(-0.2)).toBe('1 CE');
  });

  it('can be typed back to the same year, for every year but 0', () => {
    const missed = EVERY_YEAR.filter((y) => parseYear(scaleYear(y)) !== y);
    expect(missed).toEqual([0]);
    expect(parseYear(calendarLabel(0))).toBe(1);
  });

  it('reads aloud what the screen shows', () => {
    expect(calendarLabel(-12345)).toBe('12,300 BCE');
    expect(spokenTime(-12345)).toBe('14,400 years ago, 12,300 BCE, modelled');
    expect(spokenTime(1500)).toBe('525 years ago, 1500 CE');
    expect(spokenTime(2024)).toBe('1 year ago, 2024 CE');
    expect(sliderAria(-3214.4)).toEqual({
      'aria-label': 'Time',
      'aria-valuemin': -100000,
      'aria-valuemax': 2025,
      'aria-valuenow': -3214,
      'aria-valuetext': '5,239 years ago, 3214 BCE',
    });
  });
});

describe('snapping to a moment', () => {
  const WIDTH = 356; // the bar on a 390 px phone
  const x = (year: number) => BAR_SCALE.posAt(year) * WIDTH;

  it('reaches further for a finger than for a mouse', () => {
    expect(momentNear(BAR_SCALE, x(toba.year) - 9, WIDTH, 'touch')).toBe(toba);
    expect(momentNear(BAR_SCALE, x(toba.year) - 9, WIDTH, 'mouse')).toBeNull();
    expect(momentNear(BAR_SCALE, x(toba.year) - 6, WIDTH, 'mouse')).toBe(toba);
  });

  it('goes to a marker beside the needle when the press is nearer the marker, else grabs the needle', () => {
    expect(x(sahul.year) - x(outOfAfrica.year)).toBeLessThan(4);
    expect(pressAt(BAR_SCALE, x(sahul.year), WIDTH, 'touch', outOfAfrica.year).time).toBe(sahul.year);
    expect(pressAt(BAR_SCALE, x(outOfAfrica.year), WIDTH, 'touch', outOfAfrica.year).time).toBe(outOfAfrica.year);
    expect(pressAt(BAR_SCALE, x(1500) + 12, WIDTH, 'touch', 1500)).toEqual({ time: 1500, hold: 0 });
  });

  it('jumps to the pointer away from needle and markers', () => {
    const press = pressAt(BAR_SCALE, WIDTH * 0.9, WIDTH, 'mouse', toba.year);
    expect(press.time).toBeCloseTo(BAR_SCALE.timeAt(0.9), 6);
    expect(press.hold).toBe(0);
  });

  it('holds a press on a moment through a wobble, then follows the pointer', () => {
    const start = pressAt(BAR_SCALE, x(toba.year), WIDTH, 'touch');
    expect(start).toEqual({ time: toba.year, hold: 8 });
    let d = dragStart(start.time, 100, start.hold);
    for (const at of [102, 97, 108]) d = dragMove(d, at, 0, WIDTH, BAR_SCALE.posAt(toba.year));
    expect(d.pos).toBe(BAR_SCALE.posAt(toba.year));
    d = dragMove(d, 130, 0, WIDTH, BAR_SCALE.posAt(toba.year) + 30 / WIDTH);
    expect(d.pos).toBeCloseTo(BAR_SCALE.posAt(toba.year) + 30 / WIDTH, 3);
    // once away, coming back near where it was pressed moves the needle like any drag
    const away = d.pos;
    // the hold is spent: a move shorter than it, from where the drag now is, counts too
    expect(dragMove(d, 132, 0, WIDTH, away + 2 / WIDTH).pos).toBeGreaterThan(away);
    expect(dragMove(d, 101, 0, WIDTH, BAR_SCALE.posAt(toba.year)).pos).toBeLessThan(away);
  });
});

describe('slider keys', () => {
  const press = (key: string, more: Partial<Record<'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey', boolean>> = {}) =>
    keyTime({ key, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, ...more }, 1500);

  it.each([
    ['ArrowLeft', 1480],
    ['ArrowDown', 1480],
    ['ArrowRight', 1520],
    ['ArrowUp', 1520],
    ['PageDown', 1400],
    ['PageUp', 1600],
    ['Home', -100000],
    ['End', 2025],
    ['a', null],
  ])('%s from 1500 goes to %p', (key, year) => {
    expect(press(key)).toBe(year);
  });

  it('takes ten steps with Shift and leaves the browser its shortcuts', () => {
    expect(press('ArrowRight', { shiftKey: true })).toBe(1600);
    expect([press('ArrowLeft', { altKey: true }), press('Home', { ctrlKey: true }), press('ArrowRight', { metaKey: true })]).toEqual([
      null,
      null,
      null,
    ]);
  });

  it('steps over year zero without a repeated or missing label', () => {
    const years = [-100, -50, 0, 50].map((y) => calendarLabel(stepBy(y, 1, 50)));
    expect(years).toEqual(['50 BCE', '1 CE', '50 CE', '100 CE']);
  });
});
