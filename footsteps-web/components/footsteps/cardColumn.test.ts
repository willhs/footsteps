// The column's rule over every mix of things clicked, pointed at and in frame (cardColumn.page.test.tsx pins named cases on the page).
import { cardColumn, type ColumnInput } from './cardColumn';
import type { Selection } from './selection';

const YEAR = 1000;
const at = { x: 700, y: 100 };
const place: Selection = { place: [1, 2], group: null, person: null, mark: null };
const person = { id: 1 } as unknown as NonNullable<Selection['person']>;
const other = at as NonNullable<ColumnInput['pointing']['other']>;
const shelter = at as NonNullable<ColumnInput['pointing']['shelter']>;

const EVERY: ColumnInput[] = [];
for (const peopleView of [true, false])
  for (const selection of [null, place, { ...place, person }])
    for (const overOther of [null, other])
      for (const overShelter of [null, shelter])
        for (const land of [null, { ...at, lon: 3, lat: 4 }])
          for (const followed of [null, person])
            for (const inFrame of [null, person])
              EVERY.push({ time: YEAR, peopleView, size: { width: 1024, height: 768 }, selection, pointing: { other: overOther, shelter: overShelter, land }, followed, inFrame });

test('never more than one main card: an open one, someone in frame, or the land pointed at', () => {
  for (const input of EVERY) {
    const { open, featured, land, busy } = cardColumn(input);
    expect([open, featured, land].filter(Boolean).length).toBeLessThanOrEqual(1);
    expect(busy).toBe(!!(open || featured));
  }
});

test('never two things pointed at, and the land is remembered only when it is what is pointed at', () => {
  for (const input of EVERY) {
    const { pointed, land, spot } = cardColumn(input);
    expect(spot).toBe(pointed ? null : input.pointing.land);
    expect(land === null || land === spot).toBe(true);
  }
});

test('before the window has a size, no corner is kept clear', () => {
  const land = { x: 1, y: 5000, lon: 3, lat: 4 };
  const input = { ...EVERY[0], pointing: { other: null, shelter: null, land } };
  expect(cardColumn(input).land).toBeNull();
  expect(cardColumn({ ...input, size: undefined }).land).toBe(land);
});
