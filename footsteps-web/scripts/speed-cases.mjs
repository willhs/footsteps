// What scripts/speed.mjs times. Each case calls the app's own entry points, so the app chooses the numbers (how many spots a
// cell, the camp layout): a timing of an inner function with numbers typed here measured something the app never does.
//
// The data shape:
//   Case = { id, about, entries, reads, setup(load) -> state, before?(load, state) -> arg, run(load, state, arg) }
// `setup`, `before` and `run` are sent to the page as their own text: they use nothing outside themselves. `load(id)` is the
// side's module. Only `run` is timed. `entries` are the modules loaded; `reads` the files under public/ the case depends on.

/** The year every case is built for (the invented population of scripts/speed.mjs is made for it too). */
export const YEAR = 1500;

const HOOKS = 'components/footsteps/hooks';
const LAYERS = 'components/footsteps/layers';

/** The groups of one view, from the year's cells and the real site terrain, water and settlement catalogue. */
const groups = {
  entries: [`${HOOKS}/gridData.ts`, `${HOOKS}/correctWorld.ts`, `${LAYERS}/siteRanking.ts`, 'lib/dataFiles.ts', 'lib/dataImage.ts'],
  reads: ['sites', 'water', 'settlements.json', 'dwellings.json'],
  setup: async (load) => {
    const { readYearGrid } = load('components/footsteps/hooks/gridData.ts');
    const { dataUrl } = load('lib/dataFiles.ts');
    const { readDataImage } = load('lib/dataImage.ts');
    // `settlements` is always on today; before 2026-12-28 it had to be asked for, so an older base can still be timed.
    const { data, settlement } = await readYearGrid(1500, { settlements: true }).inputs();
    if (!settlement?.sites) throw new Error('the site images did not load, so groups would take invented places');
    const planes = async (url, channels) => {
      const { width, height, data: rgba } = await readDataImage(url, url);
      // A plain loop: these are tens of millions of pixels, and `Uint8Array.from` with a function takes seconds over them.
      return [width, height, ...channels.map((c) => {
        const plane = new Uint8Array(width * height);
        for (let i = 0; i < plane.length; i++) plane[i] = rgba[i * 4 + c];
        return plane;
      })];
    };
    const [width, height, depth, packed] = await planes(dataUrl('siteImages', 'terrain'), [0, 1]);
    const [waterWidth, waterHeight, code] = await planes(dataUrl('water', 'distance'), [0]);
    return { data, settlement, layers: { terrain: { width, height, depth, packed }, water: { width: waterWidth, height: waterHeight, code } } };
  },
  /** A ranker that has ranked nothing yet, as on a first visit. */
  ranker: (load, state) =>
    load('components/footsteps/layers/siteRanking.ts').createSiteRanker(state.layers, load('components/footsteps/hooks/correctWorld.ts').HYDE_WIDTH),
  build: (load, state, sites) =>
    load('components/footsteps/hooks/gridData.ts').yearUnits(
      { year: 1500, data: state.data, settlement: { ...state.settlement, sites } },
      { west: 8, south: 42, east: 18, north: 50 }, // about a screen of northern Italy and the Alps
    ),
};

/** Close-up people in a view of 250 villages by the Nile, and after a pan that keeps 190 of them. */
const people = {
  entries: [`${LAYERS}/peopleGen.ts`, `${LAYERS}/PeopleLayer.ts`, `${LAYERS}/units.ts`, 'lib/rivers.ts', 'lib/riverBanks.ts', 'lib/campSiting.ts', 'lib/routine.ts', 'lib/dataFiles.ts'],
  reads: ['water/rivers.json'],
  setup: async (load) => {
    const { dataUrl } = load('lib/dataFiles.ts');
    const rivers = load('lib/rivers.ts').decodeRivers(await (await fetch(dataUrl('water', 'rivers'))).json());
    const banks = load('lib/riverBanks.ts').riverBanks(rivers);
    const { UnitKind } = load('components/footsteps/layers/units.ts');
    const gridOf = (across, down, step, group) =>
      Array.from({ length: across }, (_, c) => Array.from({ length: down }, (_, r) => ({ lon: 30.9 + c * step, lat: 29.9 + r * step, ...group })));
    const villages = gridOf(31, 10, 0.02, { kind: UnitKind.Village, from: 280, to: 300 });
    const towns = gridOf(6, 3, 0.07, { kind: UnitKind.Glow, from: 95_000, to: 100_000 });
    return { rivers, banks, held: villages.slice(0, 25), panned: villages.slice(6, 31), towns: towns.slice(1, 6) };
  },
  /** The hook's work (hooks/useStreetScene.ts): each group sited by its river, its people, their prints and day plans. */
  build: (load, state, columns, cache) => {
    const { peopleForMorph } = load('components/footsteps/layers/peopleGen.ts');
    const { footprintData } = load('components/footsteps/layers/PeopleLayer.ts');
    const { siteClose } = load('lib/campSiting.ts');
    const { planOf, planAttributes } = load('lib/routine.ts');
    const sited = columns.flat().map((g) => {
      const [lon, lat] = siteClose(state.rivers, state.banks, g.lon, g.lat, g.kind);
      return { ...g, lon, lat, home: [g.lon, g.lat] };
    });
    const built = peopleForMorph(sited, 1500, 'households', state.banks, cache);
    for (const part of [built.steady, built.leaving, built.entering]) {
      footprintData(part);
      for (const person of part) planAttributes(planOf(person, 0));
    }
  },
};

/** A case's functions, as the page takes them. `shared` helpers ride along by name. */
const onGroups = { entries: groups.entries, reads: groups.reads, shared: { ranker: groups.ranker, build: groups.build } };
const onPeople = { entries: people.entries, reads: people.reads, shared: { build: people.build } };

export const CASES = [
  {
    id: 'groups',
    about: 'Placing a view’s groups with nothing ranked yet, as on a first visit',
    ...onGroups,
    setup: groups.setup,
    before: (load, state, shared) => shared.ranker(load, state),
    run: (load, state, sites, shared) => shared.build(load, state, sites),
  },
  {
    id: 'groups-again',
    about: 'The same view with its spots already ranked, as after a step in time',
    ...onGroups,
    setup: groups.setup,
    before: (load, state, shared) => (state.sites ??= shared.ranker(load, state)),
    run: (load, state, sites, shared) => shared.build(load, state, sites),
  },
  {
    id: 'cells',
    about: 'The whole world’s cells from a year’s population image: every correction step',
    entries: [`${HOOKS}/gridData.ts`, 'lib/dataImage.ts'],
    reads: [],
    shared: {},
    setup: async (load) => {
      const { gridUrl } = load('components/footsteps/hooks/gridData.ts');
      return { pixels: await load('lib/dataImage.ts').readDataImage(gridUrl(1500), 'Grid') };
    },
    run: (load, state) => load('components/footsteps/hooks/gridData.ts').gridDataFrom(1500, state.pixels, null),
  },
  {
    id: 'people',
    about: 'Close-up people for 250 villages, from nothing',
    ...onPeople,
    setup: people.setup,
    run: (load, state, arg, shared) => shared.build(load, state, state.panned, load('components/footsteps/layers/peopleGen.ts').newPeopleCache?.()),
  },
  {
    id: 'people-pan',
    about: 'The same people after a pan that keeps most villages',
    ...onPeople,
    setup: people.setup,
    before: (load, state, shared) => {
      const cache = load('components/footsteps/layers/peopleGen.ts').newPeopleCache?.();
      shared.build(load, state, state.held, cache);
      return cache;
    },
    run: (load, state, cache, shared) => shared.build(load, state, state.panned, cache),
  },
  {
    id: 'towns',
    about: 'Close-up people for 15 towns of 100,000, from nothing',
    ...onPeople,
    setup: people.setup,
    run: (load, state, arg, shared) => shared.build(load, state, state.towns, load('components/footsteps/layers/peopleGen.ts').newPeopleCache?.()),
  },
];
