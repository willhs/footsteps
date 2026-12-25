// The worker answers a year twice: its decoded grid first, then the full snapshot with units. The far-out firelight
// (loadGridData) must not wait for the units; loadGrid still waits for everything.
// View morphs go to a second worker of their own, so a whole year being built never holds them up.
type Listener = ((event: { data: unknown }) => void) | null;
type FakeWorker = { onmessage: Listener; onerror: null; postMessage: (m: unknown) => void; terminate(): void; sent: unknown[] };
const sent: unknown[] = [];
const workers: FakeWorker[] = [];
jest.mock('./gridWorkerClient', () => ({
  createGridWorker: () => {
    const made: FakeWorker = { onmessage: null, onerror: null, sent: [], terminate() {}, postMessage: (m) => (sent.push(m), made.sent.push(m)) };
    workers.push(made);
    return made;
  },
}));

import { holdBuilds, holdGroups, loadGrid,loadGridData, loadGridOnly, loadUnitMorph, loadViewMorph } from './gridLoader';

const grid = (year: number) => ({ year, length: 1 }) as never;
/** The worker that was sent the message answers it (the build worker for years, the view worker for views). */
const reply = (data: unknown) => {
  const id = (data as { id?: string }).id;
  const to = id ? workers.find((w) => w.sent.some((m) => (m as { id?: string }).id === id)) : workers[0];
  to?.onmessage?.({ data });
};
const settled = async <T,>(p: Promise<T>) => {
  let done = false;
  p.then(() => (done = true), () => (done = true));
  await new Promise((r) => setTimeout(r, 0));
  return done;
};

const buildWorker = () => workers[0];
const viewWorker = () => workers[1];

it('gives the grid as soon as it is decoded, before the units', async () => {
  const data = loadGridData(-1000);
  const full = loadGrid(-1000);
  expect(buildWorker().sent).toEqual([{ year: -1000 }]); // one request for both
  expect(viewWorker().sent).toEqual([{ id: expect.any(String), year: -1000, gridOnly: true }]); // and the grid alone
  reply({ year: -1000, data: grid(-1000) });
  await expect(data).resolves.toEqual(grid(-1000));
  expect(await settled(full)).toBe(false);
  // Asked again while the units build: answered from the early grid, no new request.
  await expect(loadGridData(-1000)).resolves.toEqual(grid(-1000));
  reply({ year: -1000, snapshot: { year: -1000, data: grid(-1000) } });
  await expect(full).resolves.toMatchObject({ year: -1000 });
  expect(sent).toHaveLength(2);
});

it('takes the grid from the view worker when the build worker is busy with another year', async () => {
  const data = loadGridData(-3000);
  const full = loadGrid(-3000);
  const alone = viewWorker().sent.slice(-1)[0] as { id: string };
  reply({ id: alone.id, grid: grid(-3000) });
  await expect(data).resolves.toEqual(grid(-3000));
  await expect(loadGridData(-3000)).resolves.toEqual(grid(-3000)); // held until the snapshot
  expect(await settled(full)).toBe(false);
  reply({ year: -3000, data: grid(-3000) }); // the build worker's copy, later: nothing changes
  reply({ year: -3000, snapshot: { year: -3000, data: grid(-3000) } });
  await expect(full).resolves.toMatchObject({ year: -3000 });
});

it('still answers from the full snapshot if no early grid comes', async () => {
  const data = loadGridData(0);
  reply({ year: 0, snapshot: { year: 0, data: grid(0) } });
  await expect(data).resolves.toEqual(grid(0));
});

it('rejects the grid when the year fails', async () => {
  const data = loadGridData(100);
  reply({ year: 100, error: 'HTTP 404' });
  await expect(data).rejects.toThrow('HTTP 404');
});

it('asks the view worker for the view alone until the pair\'s whole morph is in', async () => {
  const region = { west: 10, south: 40, east: 15, north: 45 };
  sent.length = 0;
  const view = loadViewMorph(200, 300, region)!;
  expect(sent).toEqual([{ id: expect.any(String), fromYear: 200, toYear: 300, region, view: true }]);
  const viewWorker = workers.find((w) => w.sent.includes(sent[0]));
  expect(viewWorker).not.toBe(workers[0]); // not the worker that builds whole years
  reply({ id: (sent[0] as { id: string }).id, view: { data: 'groups' } });
  await expect(view).resolves.toEqual({ data: 'groups' });
  expect(loadViewMorph(200, 300, region)).toBe(view); // held: asked once
  expect(sent).toHaveLength(1);
  // Once the pair's whole morph is in, or for a region as wide as the world: nothing to get ahead of.
  const whole = loadUnitMorph(-1000, 0, region);
  await new Promise((r) => setTimeout(r, 0));
  reply({ id: (sent[sent.length - 1] as { id: string }).id, morph: 'all' });
  await whole;
  expect(loadViewMorph(-1000, 0, region)).toBeNull();
  expect(loadViewMorph(200, 300, { west: -180, south: -90, east: 180, north: 90 })).toBeNull();
});

it('asks the worker for the grid alone for the warm-up, once per year', async () => {
  sent.length = 0;
  const first = loadGridOnly(700);
  const again = loadGridOnly(700);
  expect(sent).toEqual([{ id: expect.any(String), year: 700, gridOnly: true }]);
  expect(again).toBe(first);
  reply({ id: (sent[0] as { id: string }).id, grid: grid(700) });
  await expect(first).resolves.toEqual(grid(700));
  expect(await settled(loadGridOnly(800))).toBe(false); // a new year is a new request
  expect(sent).toHaveLength(2);
});

it('asks the view worker for the warm-up grid even while a full request is under way, and fails with it', async () => {
  sent.length = 0;
  const full = loadGrid(900);
  const only = loadGridOnly(900);
  expect(buildWorker().sent.slice(-1)[0]).toEqual({ year: 900 });
  const alone = viewWorker().sent.slice(-1)[0] as { id: string; year: number };
  expect(alone).toMatchObject({ year: 900, gridOnly: true });
  reply({ id: alone.id, grid: grid(900) });
  await expect(only).resolves.toEqual(grid(900));
  reply({ year: 900, snapshot: { year: 900, data: grid(900) } });
  await full;
  const failing = loadGridOnly(1000);
  reply({ id: (viewWorker().sent.slice(-1)[0] as { id: string }).id, error: 'HTTP 404' });
  await expect(failing).rejects.toThrow('HTTP 404');
});

describe('a far-out opening holds the whole-year builds', () => {
  const builds = () => buildWorker().sent.filter((m) => !(m as { id?: string }).id);

  it('reads the grid alone until the first people, then builds what was asked', async () => {
    let drawn = () => {};
    holdBuilds(new Promise<void>((resolve) => (drawn = resolve)));
    const before = builds().length;
    const data = loadGridData(500);
    const alone = viewWorker().sent.slice(-1)[0] as { id: string };
    expect(alone).toMatchObject({ year: 500, gridOnly: true });
    reply({ id: alone.id, grid: grid(500) });
    await expect(data).resolves.toEqual(grid(500)); // the firelight can draw
    expect(builds()).toHaveLength(before);
    drawn();
    await new Promise((r) => setTimeout(r, 0));
    expect(builds().slice(before)).toEqual([{ year: 500 }]);
  });

  it('does not hold someone who wants the groups', async () => {
    holdBuilds(new Promise<void>(() => {}));
    const before = builds().length;
    void loadUnitMorph(600, 700, { west: 0, south: 0, east: 1, north: 1 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 0));
    expect(builds().slice(before)).toEqual([{ year: 700 }]);
  });
});

describe('a link that opens on the groups holds what places them until the people are in', () => {
  const region = { west: 0, south: 0, east: 1, north: 1 };
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const views = () => viewWorker().sent.filter((m) => (m as { view?: true }).view);

  it.each([
    ['are in', () => Promise.resolve()],
    ['fail', () => Promise.reject(new Error('HTTP 404'))],
  ])('reads grids at once, and asks for builds and views once they %s', async (name, outcome) => {
    const year = name === 'fail' ? 1500 : 1100; // apart: views are cached per pair
    let settle = () => {};
    holdGroups(new Promise<void>((resolve, reject) => (settle = () => void outcome().then(resolve, reject))));
    sent.length = 0;
    void loadGridData(year).catch(() => {});
    loadViewMorph(year, year + 100, region)?.catch(() => {});
    await tick();
    expect(sent).toEqual([{ id: expect.any(String), year, gridOnly: true }]); // the firelight's grid, nothing else
    const before = views().length;
    settle();
    await tick();
    expect(buildWorker().sent.slice(-1)[0]).toEqual({ year });
    expect(views()).toHaveLength(before + 1);
    // Open for good: the next request goes straight out.
    loadViewMorph(year + 200, year + 300, region)?.catch(() => {});
    expect(views()).toHaveLength(before + 2);
  });
});

describe('a link that opens on the groups builds the whole years after the view', () => {
  const region = { west: 0, south: 0, east: 1, north: 1 };
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const builds = () => buildWorker().sent.filter((m) => !(m as { id?: string }).id);

  it.each([
    ['is built', { view: { data: 'groups' } }],
    ['fails', { error: 'HTTP 404' }],
  ])('holds them, though the whole map is asked for too, until the view %s', async (name, answer) => {
    const year = name === 'fails' ? 1700 : 1600;
    holdBuilds(new Promise<void>(() => {}), 'view');
    const before = builds().length;
    loadViewMorph(year, year + 10, region)?.catch(() => {});
    void loadUnitMorph(year, year + 10, region).catch(() => {});
    await tick();
    expect(builds()).toHaveLength(before);
    reply({ id: (viewWorker().sent.slice(-1)[0] as { id: string }).id, ...answer });
    await tick();
    expect(builds().slice(before)).toEqual([{ year: year + 10 }]);
  });

  it('does not wait when there is no view to build (the whole world is the view)', async () => {
    holdBuilds(new Promise<void>(() => {}), 'view');
    const before = builds().length;
    void loadGrid(1800).catch(() => {});
    expect(builds()).toHaveLength(before);
    expect(loadViewMorph(1800, 1810, { west: -180, south: -90, east: 180, north: 90 })).toBeNull();
    expect(builds().slice(before)).toEqual([{ year: 1800 }]);
  });
});
