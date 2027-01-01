// What the page hands every hook, the canvas and every part of the display, in several views: who gets what, the order the layers are
// drawn in, the markup round the parts, and how often the page renders. The hooks and parts are stand-ins; the wiring between them is
// real. Written against the page while it was one long function (docs/tasks/0038-footsteps-footstepsviz-tsx-stop-every-change/plan.md).
import { act, fireEvent, render } from '@testing-library/react';
import FootstepsViz from './FootstepsViz';
import { resetFlags } from '@/lib/flags';
import { UnitKind } from './layers/units';

/** Each stand-in's last arguments, and how often it was called. */
const mockCalls = new Map<string, { args: unknown[]; times: number }>();
/** Things made by stand-ins, so an argument reads as where it came from. */
const mockNames = new Map<unknown, string>();
const mockFixtures = new Map<string, unknown>();
// Functions, not constants: the stand-ins below are made before this file's constants are.
function mockTag<T>(name: string, it: T): T {
  mockNames.set(it, name);
  return it;
}
function mockCall(name: string, args: unknown[]) {
  mockCalls.set(name, { args, times: (mockCalls.get(name)?.times ?? 0) + 1 });
}
/** A part of the display: remembers its props and leaves a mark in the page. */
function mockPart(name: string) {
  return function Part(props: object) {
    mockCall(name, [props]);
    return <i data-part={name} />;
  };
}
/** The same thing at every render, as a hook's kept value is. */
function mockFixed<T>(name: string, it: T): T {
  const known = mockFixtures.get(name) ?? mockTag(name, it);
  mockFixtures.set(name, known);
  return known as T;
}
function mockHook(name: string, value: () => unknown) {
  return (...args: unknown[]) => {
    mockCall(name, args);
    return value();
  };
}

const mockWorld = { zoom: 15, touch: false, phone: false, on: true, step: 'covered', people: 1, waiting: null as [number, number] | null, inFrame: true, pointed: false };
const START = { ...mockWorld };

const mockPerson = { id: 'someone', position: [10, 20], groupKind: 1, groupPeople: 30, age: 30, female: true };
const mockFollowed = { ...mockPerson, id: 'followed' };

jest.mock('./views/MapCamera', () => ({
  useMapCamera: (props: { view: object }) => {
    mockCall('useMapCamera', [props]);
    return mockFixed('camera', { viewState: mockTag('drawn view', { ...props.view, pitch: 30 }), lift: 12, onViewStateChange: mockTag('camera.change', () => {}), farZMultiplier: 1 });
  },
  MapCanvas: mockPart('MapCanvas'),
}));
jest.mock('./hooks/useGlobeViewState', () => () => ({ viewState: { zoom: mockWorld.zoom, longitude: 1, latitude: 2 }, onViewStateChange: mockFixed('moveView', () => {}), isZooming: false, isPanning: true }));
jest.mock('./hooks/useSunDial', () => (...args: unknown[]) => {
  mockCall('useSunDial', args);
  return { now: mockFixed('now', new Date(5)), lightLon: 1.1, lightLat: 2.2, shownHour: 10, shownPhase: 'day', linkHour: 10, linkSun: 'north', turnDial: mockFixed('turnDial', () => {}) };
});
jest.mock('./hooks/useCloseUp', () => ({
  useCloseUp: (props: { flags: object }) => {
    mockCall('useCloseUp', [props]);
    const rules = mockWorld.on ? { on: true, onMap: true, lit: true, wild: true } : { on: false, onMap: false, lit: false, wild: false };
    // One object, as the real hook's parts are kept, but with this render's flags: the first render's are the defaults.
    return Object.assign(mockFixed('closeUp', { step: mockWorld.step, flags: props.flags, rules: mockTag('closeUp.rules', rules), rulesAt: mockTag('closeUp.rulesAt', () => rules), dwellings: mockTag('dwellings', {}), banks: mockTag('banks', {}), people: { smoke: 'from closeUp.people' } }), { flags: props.flags });
  },
  useCloseUpScene: (props: object) => {
    mockCall('useCloseUpScene', [props]);
    return { layers: ['ground'], light: mockFixed('light', {}), shelterHover: mockWorld.pointed ? mockFixed('shelterHover', { x: 700, y: 100 }) : null };
  },
}));
jest.mock('./hooks/useTerrainLayers', () => mockHook('useTerrainLayers', () => ({ layers: mockFixed('terrain.layers', []), era: mockFixed('era', {}) })));
jest.mock('./hooks/useCloseUpGround', () => mockHook('useCloseUpGround', () => mockFixed('closeUpGround', { world: mockFixed('world', {}) })));
jest.mock('./hooks/useGroundWet', () => mockHook('useGroundWet', () => mockFixed('wet', () => false)));
jest.mock('./hooks/useWildHerds', () => mockHook('useWildHerds', () => ({ layers: ['wild'], labels: <i data-part="wild labels" />, herds: mockFixed('wild.herds', []) })));
jest.mock('./hooks/useSmokeLayer', () => mockHook('useSmokeLayer', () => ['smoke']));
jest.mock('./hooks/usePresenceLayers', () => mockHook('usePresenceLayers', () => ({ layers: ['firelight'], waiting: mockWorld.waiting })));
jest.mock('./hooks/useNameBook', () => mockHook('useNameBook', () => mockFixed('names', {})));
jest.mock('./hooks/useScenariosInView', () => mockHook('useScenariosInView', () => mockFixed('scenarios', { ice: true })));
jest.mock('./hooks/useGridLayer', () => mockHook('useGridLayer', () => ({
  layers: ['groups'], grid: mockFixed('grid', { adjusted: false }), unresolved: mockFixed('unresolved', {}), loading: null, groupsShown: true, anyGroupIn: mockFixed('anyGroupIn', () => true),
  blend: { people: mockWorld.people, units: 0.8, glow: 0.2, pickable: true }, people: mockFixed('people', [{}]), shelters: mockFixed('shelters', [{}]), inView: mockFixed('inView', {}), hearths: mockFixed('hearths', []), villages: mockFixed('villages', [{}]),
})));
jest.mock('./hooks/useOtherHumansLayer', () => mockHook('useOtherHumansLayer', () => ({
  below: ['other humans below'], above: ['other humans above'], people: mockFixed('other people', []), bands: mockFixed('bands', []), marks: mockFixed('marks', []), hover: null, pick: () => null,
})));
jest.mock('./hooks/useHoverPoint', () => mockHook('useHoverPoint', () => ({ point: mockFixed('hoverPoint', { x: 700, y: 100, lon: 33, lat: 44 }), touch: mockWorld.touch, bind: mockFixed('hoverBind', {}) })));
jest.mock('./hooks/useFeaturedPerson', () => mockHook('useFeaturedPerson', () => (mockWorld.inFrame ? mockPerson : null)));
jest.mock('./hooks/useOtherHumansInView', () => mockHook('useOtherHumansInView', () => ['Neanderthals']));
jest.mock('./hooks/useEmptyViewNote', () => mockHook('useEmptyViewNote', () => 'No one here'));
jest.mock('../../lib/whoTheyKnew', () => ({ whoTheyKnew: mockHook('whoTheyKnew', () => mockFixed('knew', { rings: [] })) }));
jest.mock('./layers/knewRings', () => ({ knewRingsLayer: (knew: object | null) => (knew ? 'rings' : null) }));
jest.mock('../../lib/datedNotes', () => ({ datedNotes: mockHook('datedNotes', () => mockFixed('dated', [])) }));
jest.mock('../../lib/lazyModule', () => ({
  ...jest.requireActual('../../lib/lazyModule'),
  prefetchAfterFirstView: (it: string) => void mockCall(`prefetch ${it}`, []),
  useLazy: (it: unknown, wanted: boolean) => (wanted && typeof it === 'function' ? { default: it } : null),
}));
jest.mock('./overlays/howWeKnowLazy', () => ({ HOW_WE_KNOW: Object.assign(mockPart('HowWeKnow'), { toString: () => 'how' }) }));
jest.mock('./overlays/avatarLazy', () => ({ AVATAR_3D: 'avatar' }));
jest.mock('./overlays/aliveLazy', () => ({
  SOUND_BUTTON: mockPart('SoundButton'),
  FOLLOW_DAY: (props: { onLayers: (l: string[]) => void; onFollow: (p: object) => void }) => {
    mockCall('FollowDay', [props]);
    return <button aria-label="follow" data-testid="follow" onClick={() => { props.onLayers(['followed']); props.onFollow(mockFollowed); }} />;
  },
}));
jest.mock('../ui/WhatToDraw', () => mockPart('WhatToDraw'));
jest.mock('../ui/CameraButtons', () => mockPart('CameraButtons'));
jest.mock('../ui/TimeOfDayDial', () => mockPart('TimeOfDayDial'));
jest.mock('../ui/FrameRate', () => mockPart('FrameRate'));
jest.mock('../ui/usePhone', () => () => mockWorld.phone);
jest.mock('./overlays/MapLabels', () => mockPart('MapLabels'));
jest.mock('./overlays/PersonPanel', () => ({ __esModule: true, default: mockPart('PersonPanel'), KnewBlock: mockPart('KnewBlock') }));
jest.mock('./overlays/PlaceCard', () => mockPart('PlaceCard'));
jest.mock('./overlays/FeaturedPerson', () => mockPart('FeaturedPerson'));
jest.mock('./overlays/OtherHumansKey', () => mockPart('OtherHumansKey'));
jest.mock('./overlays/OtherHumansTooltip', () => mockPart('OtherHumansTooltip'));
jest.mock('./overlays/ShelterTooltip', () => mockPart('ShelterTooltip'));
jest.mock('./FirstHints', () => mockPart('FirstHints'));
jest.mock('./hooks/useRegionalGroup', () => mockHook('useRegionalGroup', () => mockFixed('region', {})));
jest.mock('./hooks/useLargestSettlement', () => mockHook('useLargestSettlement', () => mockFixed('largest', {})));
jest.mock('./layers/personCard', () => ({ personCard: mockHook('personCard', () => mockFixed('person card', {})) }));
jest.mock('./selection', () => ({ ...jest.requireActual('./selection'), dayRequest: mockHook('dayRequest', () => mockFixed('day request', {})) }));
jest.mock('../../lib/theirGroup', () => ({ loadGroups: () => new Promise(() => {}) }));

/** An argument as text: a stand-in's own thing by its name, everything else by its value. */
function said(it: unknown): unknown {
  if (it !== null && (typeof it === 'object' || typeof it === 'function') && mockNames.has(it)) return `<${mockNames.get(it)}>`;
  if (typeof it === 'function') return '<function>';
  if (Array.isArray(it)) return it.map(said);
  if (it instanceof Date) return it.toISOString();
  // The two records everyone is given: written out once a view, by name after that.
  if (it && typeof it === 'object' && 'routineEpoch' in it) return '<ctx>';
  if (it && typeof it === 'object' && 'debugModes' in it) return '<page flags>';
  return plain(it);
}
function plain(it: unknown): unknown {
  if (it && typeof it === 'object') return Object.fromEntries(Object.entries(it).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, said(v)]));
  return it;
}
/** One line a stand-in, so a change reads as the lines of whoever is given something else. */
const given = () => [...mockCalls].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, { args }]) => `${name}: ${args.map((arg) => JSON.stringify(said(arg)) ?? 'undefined').join(', ')}`);
const propsOf = <P,>(name: string) => mockCalls.get(name)!.args[0] as P;
/** Every render of the page calls the grid's hook once. */
const renders = () => mockCalls.get('useGridLayer')!.times;

function open(query: string, world: Partial<typeof START> = {}, time = 1000) {
  Object.assign(mockWorld, START, world);
  resetFlags();
  window.history.replaceState(null, '', `/?${query}`);
  const loading = jest.fn();
  return { ...render(<FootstepsViz time={time} onLoadingChange={loading} />), loading };
}
const click = (info: object) => act(() => propsOf<{ onClick: (i: object) => void }>('MapCanvas').onClick(info));

beforeEach(() => {
  mockCalls.clear();
  mockNames.clear();
  mockFixtures.clear();
});
afterEach(() => {
  resetFlags();
  window.history.replaceState(null, '', '/');
});

test.each<[string, string, Partial<typeof START>, number]>([
  ['street zoom, everyone default', '', {}, 1000],
  ['far out, nothing in the close-up', '', { zoom: 3, on: false, step: 'flat', people: 0, inFrame: false }, 1850],
  ['between years, before HYDE', '', { zoom: 9 }, -20300],
  ['every trial on', 'knew=1&follow=1&sound=1&fps=1&wild=1&herds=1&theirgroup=1&lived=1&dpr=1', {}, 1000],
  ['most things off', 'humans=0&tags=0&names=0&routine=0&hover=0&smoke=0&shelters=0&avatar=0&pastwater=0&ice=0', {}, 1000],
  ['Grid mode', 'mode=grid', { inFrame: false }, 1000],
  ['a phone, by touch', 'sound=1', { phone: true, touch: true }, 1000],
  ['a dwelling pointed at', '', { pointed: true, inFrame: false }, 1000],
])('%s', (_, query, world, time) => {
  const { container } = open(query, world, time);
  const { ctx } = propsOf<{ ctx: object }>('useGridLayer');
  expect({ given: given(), ctx: JSON.stringify(plain(ctx)), flags: JSON.stringify(plain(propsOf<{ on: object }>('datedNotes').on)), page: container.innerHTML, renders: renders(), address: window.location.search }).toMatchSnapshot();
});

test('layers are drawn in one order, everything on', () => {
  const page = open('knew=1&follow=1');
  click({ coordinate: [10, 20], layer: { id: 'units' }, object: { kind: UnitKind.Band, people: 30 } });
  fireEvent.click(page.getByTestId('follow'));
  expect(propsOf<{ layers: string[] }>('MapCanvas').layers).toEqual([
    'ground', 'other humans below', 'wild', 'groups', 'smoke', 'firelight', 'other humans above', 'rings', 'followed',
  ]);
});

test('the rings are about the band clicked, or the band of the person clicked', () => {
  open('knew=1');
  expect(mockCalls.has('whoTheyKnew')).toBe(false);
  click({ coordinate: [11, 21], layer: { id: 'units' }, object: { kind: UnitKind.Village, people: 300 } });
  expect(mockCalls.has('whoTheyKnew')).toBe(false);
  click({ coordinate: [11, 21], layer: { id: 'units' }, object: { kind: UnitKind.Band, people: 30 } });
  expect(mockCalls.get('whoTheyKnew')!.args.slice(1)).toEqual([11, 21]);
  click({ coordinate: [11, 21], layer: { id: 'people-steady' }, object: { ...mockPerson, groupKind: UnitKind.Band } });
  expect(mockCalls.get('whoTheyKnew')!.args.slice(1)).toEqual([10, 20]);
});

test('Tab reaches the controls, top right, before the cards at the bottom', () => {
  const { container } = open('');
  const controls = container.querySelector('.ov-controls')!;
  const column = container.querySelector('.ov-column')!;
  expect(controls.compareDocumentPosition(column) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test('each panel of the controls, on a screen and on a phone', () => {
  for (const phone of [false, true]) {
    const page = open('', { phone });
    const panels: Record<string, unknown> = {};
    for (const name of phone ? ['draw', 'how'] : ['dial', 'draw', 'how']) {
      fireEvent.click(page.getByTestId(`controls-${name}`));
      panels[name] = { page: page.container.querySelector('.ov-controls')!.outerHTML, given: said(['TimeOfDayDial', 'WhatToDraw', 'HowWeKnow'].map((part) => mockCalls.get(part)?.args[0])) };
    }
    expect(panels).toMatchSnapshot(phone ? 'phone' : 'screen');
    page.unmount();
  }
});

test('a panel, a click, Escape and a followed person each render the page once more', () => {
  const page = open('follow=1&sound=1');
  const counts: Record<string, number> = {};
  const step = (name: string, run: () => void) => {
    const before = renders();
    run();
    counts[name] = renders() - before;
  };
  step('open a panel', () => fireEvent.click(page.getByTestId('controls-draw')));
  step('sound on in the menu', () => act(() => propsOf<{ live: { set: (name: string, on: boolean) => void } }>('WhatToDraw').live.set('sound', true)));
  expect(propsOf('SoundButton')).toMatchObject({ startNow: true });
  step('open a person', () => click({ coordinate: [10, 20], layer: { id: 'people-steady' }, object: mockPerson }));
  expect(given().filter((line) => /^(PersonPanel|personCard|dayRequest|use(Regional|Largest))/.test(line))).toMatchSnapshot('the person open');
  step('Escape: the panel', () => fireEvent.keyDown(window, { key: 'Escape' }));
  step('Escape: the card', () => fireEvent.keyDown(window, { key: 'Escape' }));
  step('follow', () => fireEvent.click(page.getByTestId('follow')));
  expect(counts).toMatchSnapshot();
});

test('says which years are loading, once per change, and the mode button writes the address', () => {
  const page = open('mode=units', { waiting: [900, 1000] });
  expect(page.loading.mock.calls).toEqual([[[900, 1000]]]);
  mockWorld.waiting = null;
  fireEvent.click(page.getByText('Units'));
  expect(page.loading.mock.calls).toEqual([[[900, 1000]], [null]]);
  expect(page.getByText(/^(Auto|Grid)$/)).toBeTruthy();
  expect(window.location.search).toMatchSnapshot();
});

test('the camera buttons turn the drawn view, as a right-drag would', () => {
  open('', { touch: true });
  const change = jest.fn();
  const camera = mockFixtures.get('camera') as { onViewStateChange: (c: object) => void };
  camera.onViewStateChange = change;
  act(() => propsOf<{ onCamera: (c: object) => void }>('CameraButtons').onCamera({ bearing: 0 }));
  expect(change.mock.calls).toMatchSnapshot();
});
