/** @jest-environment node */
// Views (the cells in view, built in a worker of their own) and whole years: each year is read once per worker while held.
import type { GridData, YearInputs } from './gridData';
import type { GridReply } from './gridWorker';
import { emptyCatalog } from './unitFixtures';
import { WayOfLife } from '@/lib/waysOfLife';

const mockRead = jest.fn();
jest.mock('./gridData', () => ({ ...jest.requireActual('./gridData'), readYearGrid: (...args: unknown[]) => mockRead(...args) }));

const replies: GridReply[] = [];
const scope = { postMessage: (reply: GridReply) => replies.push(reply), onmessage: null as ((e: { data: unknown }) => void) | null };
Object.assign(globalThis, { self: scope });

const cells = (): GridData => ({
  length: 1,
  cellIds: Uint32Array.of(576 * 4320 + 2310),
  positions: Float32Array.of(12.5, 42),
  people: Float32Array.of(300),
  ways: Uint8Array.of(WayOfLife.Forager),
  cellDeg: 360 / 4320,
  total: 300,
});
const settlement: YearInputs['settlement'] = { catalog: emptyCatalog(), habitat: null };
const arrive = new Map<number, () => void>();
const send = (data: unknown) => scope.onmessage!({ data });
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const kinds = () => replies.map((r) => ('view' in r ? 'view' : 'snapshot' in r ? `snapshot ${r.year}` : 'data' in r ? `data ${r.year}` : 'error' in r ? 'error' : 'morph'));
const pair = { fromYear: -2000, toYear: -1000, region: { west: 10, south: 40, east: 15, north: 45 } };

beforeAll(async () => {
  await import('./gridWorker');
});
beforeEach(() => {
  replies.length = 0;
  arrive.clear();
  mockRead.mockReset().mockImplementation((year: number) => {
    const data = cells();
    const inputs = new Promise<YearInputs>((resolve, reject) => {
      arrive.set(year, () => (year === 9999 ? reject(new Error('HTTP 404')) : resolve({ year, data, settlement })));
    });
    return { data: Promise.resolve(data), ready: inputs, inputs: () => inputs };
  });
  send({ options: { pastWater: false, spread: false } }); // forgets every year
});

test('views read each year once and build only the cells in view', async () => {
  send({ id: 'view-1', view: true, ...pair });
  send({ id: 'view-2', view: true, ...pair, fromYear: -1000, toYear: 0 });
  await settle();
  for (const year of [-2000, -1000, 0]) arrive.get(year)!();
  await settle();
  expect(kinds()).toEqual(['view', 'view']);
  expect(mockRead).toHaveBeenCalledTimes(3); // -1000 read once for both pairs
  const view = replies[0] as Extract<GridReply, { view: unknown }>;
  expect(view.view.data.length).toBeGreaterThan(0);
});

test('the view worker keeps the last few readings, not every year it was asked for', async () => {
  const years = [-5000, -4000, -3000, -2000, -1000, 0];
  for (const [i, year] of years.slice(1).entries())
    send({ id: `view-${i}`, view: true, ...pair, fromYear: years[i], toYear: year });
  await settle();
  for (const year of years) arrive.get(year)!();
  await settle();
  expect(mockRead).toHaveBeenCalledTimes(years.length);
  send({ id: 'view-again', view: true, ...pair, fromYear: -1000, toYear: 0 }); // recent: still held
  send({ id: 'view-old', view: true, ...pair, fromYear: -5000, toYear: -4000 }); // let go: read again
  await settle();
  expect(mockRead).toHaveBeenCalledTimes(years.length + 2);
});

test('the view morph equals the morph made later from the whole years', async () => {
  send({ id: 'view-1', view: true, ...pair });
  await settle();
  arrive.get(-2000)!();
  arrive.get(-1000)!();
  await settle();
  send({ id: 'morph-2', ...pair });
  await settle();
  for (const year of [-2000, -1000]) arrive.get(year)!();
  await settle();
  const [view, morph] = replies as [Extract<GridReply, { view: unknown }>, Extract<GridReply, { morph: unknown }>];
  expect(morph.morph).toEqual(view.view.data);
});

test('a view that cannot be built says so and does not hold the whole years back', async () => {
  send({ id: 'view-1', view: true, ...pair, fromYear: 9999 });
  send({ year: -1000 });
  await settle();
  arrive.get(-1000)!();
  arrive.get(9999)!();
  await settle();
  expect(kinds()).toEqual(['data -1000', 'error', 'snapshot -1000']);
});

test('a grid-only request reads the cells without the settlement files and builds no units', async () => {
  send({ id: 'grid-1', year: 500, gridOnly: true });
  await settle();
  expect(mockRead).toHaveBeenCalledTimes(1);
  expect(mockRead.mock.calls[0][1]).toMatchObject({ cellsOnly: true }); // no catalog, habitat or site images
  expect(replies).toEqual([{ id: 'grid-1', grid: expect.objectContaining({ length: 1 }) }]);
});

test('a grid-only request joins a read already started for the year', async () => {
  send({ year: 500 });
  await settle();
  send({ id: 'grid-2', year: 500, gridOnly: true });
  await settle();
  expect(mockRead).toHaveBeenCalledTimes(1);
  expect(replies.filter((r) => 'grid' in r)).toHaveLength(1);
});
