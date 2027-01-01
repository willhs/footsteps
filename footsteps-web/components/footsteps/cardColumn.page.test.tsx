/* eslint-disable react/display-name -- the stand-ins for the cards have no names */
// What the bottom left column shows on the whole page, for every kind of thing pointed at, clicked or in frame (docs/design/hud.md
// "One card at a time"). The map's hooks are stand-ins; the page's own wiring is real. Written against the page as it was before
// cardColumn.ts held the rule, so it pins what a visitor sees, not how it is decided.
import { act, fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import FootstepsViz from './FootstepsViz';
import { FIRST_RENDER_FLAGS } from '@/lib/pageFlags';
import { loadGroups } from '@/lib/theirGroup';
import { UnitKind } from './layers/units';

const YEAR = 1000;
const LATER = 1200;
/** jsdom's window is 1024 × 768: the card's corner is x < 384 and y > 224. */
const CLEAR = { x: 700, y: 100 };
const IN_CORNER = { x: 100, y: 600 };

const mockPerson = (id: string) => ({ id, position: [10, 20], kindOfHuman: undefined, groupKind: 1, groupPeople: 30, age: 30, female: true });
const PICKED = mockPerson('picked');
const FRAMED = mockPerson('framed');
const FOLLOWED = mockPerson('followed');

type Spot = { x: number; y: number };
const NOTHING = {
  mode: 'auto',
  hover: true,
  touch: false,
  other: null as Spot | null,
  shelter: null as Spot | null,
  shelters: [{}] as object[],
  sheltersOn: true,
  place: null as Spot | null,
  framed: false,
  tapped: null as 'other' | 'shelter' | null,
  sheet: true,
  theirgroup: false,
};
let mockWorld = { ...NOTHING };
let mockClick: (info: object) => void = () => {};

jest.mock('@mapbox/tiny-sdf', () => ({}));
jest.mock('./views/MapCamera', () => ({
  useMapCamera: () => ({ viewState: { zoom: 15, longitude: 0, latitude: 0 }, lift: 0, onViewStateChange: () => {} }),
  MapCanvas: ({ onClick }: { onClick: (info: object) => void }) => {
    mockClick = onClick;
    return null;
  },
}));
jest.mock('./hooks/usePageFlags', () => ({
  __esModule: true,
  liveFlag: () => false,
  default: () => {
    const { mode, hover, sheet, theirgroup, sheltersOn } = mockWorld;
    const page = { ...FIRST_RENDER_FLAGS, renderMode: mode, hover, sheet, theirgroup, globe: false, follow: true };
    return { page: { ...page, closeUp: { ...page.closeUp, shelters: sheltersOn } }, setGlobe: () => {}, setLive: () => {}, setRenderMode: () => {} };
  },
}));
jest.mock('./hooks/useGlobeViewState', () => () => ({
  viewState: { zoom: 15, longitude: 1, latitude: 2 },
  onViewStateChange: () => {},
  isZooming: false,
  isPanning: false,
}));
jest.mock('./hooks/useSunDial', () => () => ({ now: new Date(0), lightLon: 0, lightLat: 0, shownHour: 0, shownPhase: 'day', turnDial: () => {} }));
jest.mock('./hooks/useCloseUp', () => ({
  useCloseUp: () => ({ step: 'flat', flags: { shelters: mockWorld.sheltersOn, smoke: false }, rules: { on: false, wild: false }, rulesAt: () => ({}), dwellings: null, banks: null, people: {} }),
  useCloseUpScene: () => ({ layers: [], light: null, shelterHover: mockWorld.shelter && { ...mockWorld.shelter, shelter: {} } }),
}));
jest.mock('./hooks/useTerrainLayers', () => () => ({ layers: [], era: null }));
jest.mock('./hooks/useCloseUpGround', () => () => ({ world: null }));
jest.mock('./hooks/useGroundWet', () => () => null);
jest.mock('./hooks/useWildHerds', () => () => ({ layers: [], labels: null, herds: [] }));
jest.mock('./hooks/useSmokeLayer', () => () => []);
jest.mock('./hooks/usePresenceLayers', () => () => ({ layers: [], waiting: null }));
jest.mock('./hooks/useNameBook', () => () => null);
jest.mock('./hooks/useScenariosInView', () => () => ({}));
jest.mock('./hooks/useGridLayer', () => () => ({
  layers: [], grid: null, unresolved: false, blend: { people: 1, units: 1, glow: 0, pickable: true }, loading: null, people: [],
  shelters: mockWorld.shelters, inView: [], hearths: [], villages: [], groupsShown: true, anyGroupIn: true,
}));
jest.mock('./hooks/useOtherHumansLayer', () => () => ({
  below: [], above: [], people: [], bands: [], marks: [],
  hover: mockWorld.other && { ...mockWorld.other, kind: 'site' },
  pick: () => (mockWorld.tapped === 'other' ? { kind: 'site' } : null),
}));
jest.mock('./layers/shelters', () => ({
  ...jest.requireActual('./layers/shelters'),
  shelterHoverOf: () => (mockWorld.tapped === 'shelter' ? { shelter: {} } : null),
}));
jest.mock('./hooks/useHoverPoint', () => ({ enabled }: { enabled: boolean }) => ({
  point: enabled && mockWorld.place ? { ...mockWorld.place, lon: 33, lat: 44 } : null,
  touch: mockWorld.touch,
  bind: {},
}));
jest.mock('./hooks/useFeaturedPerson', () => (_people: object, _ctx: object, on: boolean) => (on && mockWorld.framed ? FRAMED : null));
jest.mock('./hooks/useOtherHumansInView', () => () => ['Neanderthals']);
jest.mock('./hooks/useEmptyViewNote', () => () => 'No one here');
// Where each asks about, when it is on.
jest.mock('./hooks/useRegionalGroup', () => (_grid: object, at: { lon: number } | null, on: boolean) => (on && at ? { people: at.lon } : null));
jest.mock('./hooks/useLargestSettlement', () => (_grid: object, _year: number, at: { lon: number } | null, on: boolean) => (on && at ? { people: at.lon } : null));
jest.mock('../../lib/theirGroup', () => ({ loadGroups: jest.fn(() => new Promise(() => {})) }));

// The code that loads on demand: "How we know this" and the follow-a-day trial, as stand-ins that say what they are given.
jest.mock('../../lib/lazyModule', () => ({ ...jest.requireActual('../../lib/lazyModule'), prefetchAfterFirstView: () => undefined, useLazy: (it: unknown) => (typeof it === 'function' ? { default: it } : null) }));
jest.mock('./overlays/howWeKnowLazy', () => ({
  HOW_WE_KNOW: ({ place }: { place: { lon: number; lat: number } }) => <i data-testid="how">{`${place.lon},${place.lat}`}</i>,
}));
jest.mock('./overlays/aliveLazy', () => ({
  SOUND_BUTTON: null,
  FOLLOW_DAY: ({ target, onFollow }: { target: { id: string } | null; onFollow: (p: object) => void }) => (
    <button data-testid="follow" onClick={() => onFollow(FOLLOWED)}>
      {target?.id ?? 'no one'}
    </button>
  ),
}));
jest.mock('./overlays/avatarLazy', () => ({ AVATAR_3D: null }));
jest.mock('../ui/MapControls', () => ({ panels }: { panels: { name: string; body: ReactNode }[] }) => <>{panels.find(({ name }) => name === 'how')!.body}</>);
jest.mock('../ui/WhatToDraw', () => () => null);
jest.mock('../ui/CameraButtons', () => () => null);
jest.mock('../ui/usePhone', () => () => false);
jest.mock('./overlays/MapLabels', () => () => null);

// The cards say which they are and what they are about.
jest.mock('./FirstHints', () => (p: { personOpen: boolean; someoneOnScreen: boolean }) => <i data-testid="hints">{`open ${p.personOpen}, on screen ${p.someoneOnScreen}`}</i>);
jest.mock('./overlays/OtherHumansKey', () => () => <i data-card="key" />);
jest.mock('./overlays/OtherHumansTooltip', () => ({ hover }: { hover: Partial<Spot> }) => <i data-card={hover.x === undefined ? 'tapped site' : 'site'} />);
jest.mock('./overlays/ShelterTooltip', () => ({ hover }: { hover: Partial<Spot> }) => <i data-card={hover.x === undefined ? 'tapped dwelling' : 'dwelling'} />);
jest.mock('./overlays/PersonPanel', () => ({
  __esModule: true,
  KnewBlock: () => null,
  default: ({ portrait, place, onClose }: { portrait: { person: { id: string } }; place: { point: { lon: number }; region: { people: number } | null }; onClose: () => void }) => (
    <section data-testid="person-card" tabIndex={-1}>
      <button aria-label="stand-in" data-card={`person ${portrait.person.id} at ${place.point.lon}, group of ${place.region?.people}`} data-testid="close" onClick={onClose} />
    </section>
  ),
}));
jest.mock('./overlays/PlaceCard', () => ({ point, open, region, largest }: { point: { lon: number }; region: { people: number } | null; largest: { people: number } | null; open?: { group: { label: string; placed: boolean } | null; onClose: () => void } }) => {
  const card = (
    <button
      aria-label="stand-in"
      data-card={`${open ? 'open' : 'hover'} place at ${point.lon}${open?.group ? `, ${open.group.label}${open.group.placed ? ' placed' : ''}` : ''}, group of ${region?.people}, town of ${largest?.people}`}
      data-testid={open && 'close'}
      onClick={open?.onClose}
    />
  );
  return open ? <section data-testid="place-card" tabIndex={-1}>{card}</section> : card;
});
jest.mock('./overlays/FeaturedPerson', () => ({ person, onOpen }: { person: { id: string }; onOpen: () => void }) => <button aria-label="stand-in" data-card={`featured ${person.id}`} data-testid="featured" onClick={onOpen} />);
jest.mock('./layers/personCard', () => ({ personCard: () => ({}) }));
jest.mock('../ui/PhoneSheet', () => ({ on, card, tall, children }: { on: boolean; card: string | null; tall: boolean; children: ReactNode }) => (
  <div data-testid="sheet" data-sheet={on ? `${card}${tall ? ', tall' : ''}` : 'off'}>
    {children}
  </div>
));

const PLACE_CLICK = { coordinate: [10, 20], layer: { id: 'ground' } };
const GROUP_CLICK = { coordinate: [10, 20], layer: { id: 'units' }, object: { kind: UnitKind.Band, people: 30 } };
const TOWN_CLICK = { coordinate: [10, 20], layer: { id: 'units' }, object: { kind: UnitKind.Glow, people: 3000 } };
const PERSON_CLICK = { coordinate: [10, 20], layer: { id: 'people-steady' }, object: PICKED };

/** The page in `world`, after `click` if there is one. `cards()` lists the column top to bottom, the notes above the cards included. */
function page(world: Partial<typeof NOTHING>, click?: object) {
  mockWorld = { ...NOTHING, ...world };
  let time = YEAR;
  const view = render(<FootstepsViz time={time} />);
  const again = (change: Partial<typeof NOTHING>, year = time) => {
    mockWorld = { ...mockWorld, ...change };
    time = year;
    // `onLoadingChange` is new each time, so the memoised page renders again as it does when a hook's state moves.
    view.rerender(<FootstepsViz time={time} onLoadingChange={() => {}} />);
  };
  const onClick = (info: object) => act(() => mockClick(info));
  if (click) onClick(click);
  return {
    again,
    click: onClick,
    get: view.getByTestId,
    column: () => view.container.querySelector('.ov-column') as HTMLElement,
    cards: () => {
      const all = view.container.querySelectorAll<HTMLElement>('.ov-column [data-card], .ov-column [data-testid="empty-view-note"]');
      return [...all].map((el) => el.dataset.card ?? 'empty note');
    },
    sheet: () => view.getByTestId('sheet').dataset.sheet,
    text: (id: string) => view.getByTestId(id).textContent,
  };
}

const NOTES = ['key', 'empty note'];
const HOVER_PLACE = 'hover place at 33, group of 33, town of 33';
const OPEN_PLACE = 'open place at 10, group of 10, town of 10';
const OPEN_PERSON = 'person picked at 10, group of 10';

describe('what the mouse is over', () => {
  test.each<[string, Partial<typeof NOTHING>, string[]]>([
    ['nothing: the notes alone', {}, NOTES],
    ['land', { place: CLEAR }, [...NOTES, HOVER_PLACE]],
    ['land, with the card turned off', { place: CLEAR, hover: false }, NOTES],
    ['a dwelling beats the land under it', { place: CLEAR, shelter: CLEAR }, [...NOTES, 'dwelling']],
    ['a site beats a dwelling and the land', { place: CLEAR, shelter: CLEAR, other: CLEAR }, [...NOTES, 'site']],
    ['a dwelling left over when none is drawn', { place: CLEAR, shelter: CLEAR, shelters: [] }, [...NOTES, HOVER_PLACE]],
    ['a dwelling with dwellings turned off', { place: CLEAR, shelter: CLEAR, sheltersOn: false }, [...NOTES, HOVER_PLACE]],
    ['the corner the card opens in', { place: IN_CORNER, shelter: IN_CORNER, other: IN_CORNER }, NOTES],
    ['a site in the corner gives way to the dwelling', { shelter: CLEAR, other: IN_CORNER }, [...NOTES, 'dwelling']],
    ['the edge of the corner is outside it', { place: { x: 384, y: 600 } }, [...NOTES, HOVER_PLACE]],
    ['the top of the corner is outside it', { place: { x: 100, y: 224 } }, [...NOTES, HOVER_PLACE]],
    ['Grid mode: land only, no groups, no empty note', { place: CLEAR, mode: 'grid' }, ['key', 'hover place at 33, group of undefined, town of undefined']],
  ])('%s', (_, world, cards) => {
    expect(page(world).cards()).toEqual(cards);
  });
});

describe('someone in frame', () => {
  test('takes the place of the notes and the land card, not of a mark pointed at', () => {
    expect(page({ framed: true, place: CLEAR }).cards()).toEqual(['featured framed']);
    expect(page({ framed: true, shelter: CLEAR }).cards()).toEqual(['dwelling', 'featured framed']);
    expect(page({ framed: true, other: CLEAR }).cards()).toEqual(['site', 'featured framed']);
  });

  test('gives way to whoever is followed, whose column is hidden on a small screen', () => {
    const it = page({ framed: true });
    expect(it.column().className).not.toContain('max-md:hidden');
    fireEvent.click(it.get('follow'));
    expect(it.cards()).toEqual(['featured followed']);
    expect(it.column().className).toContain('max-md:hidden');
    it.click(PLACE_CLICK);
    expect(it.cards()).toEqual([OPEN_PLACE]);
  });

  test('opens as the person, and closing goes back', () => {
    const it = page({ framed: true });
    expect(it.text('hints')).toBe('open false, on screen true');
    expect(it.text('follow')).toBe('framed');
    fireEvent.click(it.get('featured'));
    expect(it.cards()).toEqual(['person framed at 10, group of 10']);
    expect(it.text('hints')).toBe('open true, on screen false');
    fireEvent.click(it.get('close'));
    expect(it.cards()).toEqual(['featured framed']);
  });
});

describe('the keyboard focus', () => {
  const escape = () => fireEvent.keyDown(document.activeElement!, { key: 'Escape' });

  test('goes into a card that opens, and Escape gives it back to what opened it, drawn again', () => {
    const it = page({ framed: true });
    it.get('featured').focus();
    fireEvent.click(it.get('featured'));
    expect(document.activeElement).toBe(it.get('person-card'));
    escape();
    expect(it.cards()).toEqual(['featured framed']);
    expect(document.activeElement).toBe(it.get('featured'));
  });

  test('goes into whatever opens in the card’s place', () => {
    const it = page({}, PLACE_CLICK);
    expect(document.activeElement).toBe(it.get('place-card'));
    it.click(PERSON_CLICK);
    expect(document.activeElement).toBe(it.get('person-card'));
  });
});

describe('a click', () => {
  test.each<[string, object, Partial<typeof NOTHING>, string[]]>([
    ['on land', PLACE_CLICK, {}, [OPEN_PLACE]],
    ['on a group', GROUP_CLICK, {}, ['open place at 10, Forager band placed, group of 10, town of 10']],
    ['on a town, which is a whole cell', TOWN_CLICK, {}, ['open place at 10, Town or city, group of 10, town of 10']],
    ['on a person', PERSON_CLICK, {}, [OPEN_PERSON]],
    ['keeps its card while land is pointed at', PLACE_CLICK, { place: CLEAR }, [OPEN_PLACE]],
    ['shows a mark pointed at below the open card', PLACE_CLICK, { shelter: CLEAR, place: CLEAR }, [OPEN_PLACE, 'dwelling']],
    ['takes the featured person off', PLACE_CLICK, { framed: true }, [OPEN_PLACE]],
    ['off the map does nothing', { coordinate: undefined }, {}, NOTES],
    ['in Grid mode does nothing', PLACE_CLICK, { mode: 'grid' }, ['key']],
    ['with a mouse on a mark opens the place alone', PLACE_CLICK, { tapped: 'other' }, [OPEN_PLACE]],
  ])('%s', (_, click, world, cards) => {
    expect(page(world, click).cards()).toEqual(cards);
  });

  test('Escape and Close put the card away', () => {
    const it = page({}, PERSON_CLICK);
    expect(it.text('follow')).toBe('picked');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(it.cards()).toEqual(NOTES);
    it.click(PLACE_CLICK);
    fireEvent.click(it.get('close'));
    expect(it.cards()).toEqual(NOTES);
  });

  test('switched to Grid mode, the open card goes and the land card may show, but no one is featured', () => {
    const it = page({ framed: true }, PERSON_CLICK);
    it.again({ mode: 'grid', place: CLEAR });
    expect(it.cards()).toEqual(['key', 'hover place at 33, group of undefined, town of undefined']);
    expect(it.text('hints')).toBe('open true, on screen false');
    it.again({ mode: 'auto', place: null });
    expect(it.cards()).toEqual([OPEN_PERSON]);
  });
});

describe('a tap on a touch screen', () => {
  test.each([
    ['other', 'tapped site'],
    ['shelter', 'tapped dwelling'],
  ] as const)('on a mark (%s) shows it above the place, in its own year only', (tapped, card) => {
    const it = page({ touch: true, tapped }, PLACE_CLICK);
    expect(it.cards()).toEqual([card, OPEN_PLACE]);
    expect(it.sheet()).toBe('10,20, tall');
    it.again({}, YEAR + 0.4);
    expect(it.cards()).toEqual([card, OPEN_PLACE]);
    it.again({}, LATER);
    expect(it.cards()).toEqual([OPEN_PLACE]);
    expect(it.sheet()).toBe('10,20');
  });

  test('a mark stays when the page switches to Grid mode, outside a sheet', () => {
    const it = page({ touch: true, tapped: 'other' }, PLACE_CLICK);
    it.again({ mode: 'grid' });
    expect(it.cards()).toEqual(['key', 'tapped site']);
    expect(it.sheet()).toBe('off');
  });

  test('dwellings turned off cannot be tapped', () => {
    expect(page({ touch: true, tapped: 'shelter', sheltersOn: false }, PLACE_CLICK).cards()).toEqual([OPEN_PLACE]);
  });

  test('the sheet: on touch, with a card, unless turned off; the page is told while it is up', () => {
    const told = () => document.documentElement.dataset.phoneSheet !== undefined;
    const it = page({ touch: true });
    expect([it.sheet(), told()]).toEqual(['off', false]);
    it.click(PERSON_CLICK);
    expect([it.sheet(), told()]).toEqual(['10,20 person, tall', true]);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect([it.sheet(), told()]).toEqual(['off', false]);
    it.again({ framed: true });
    expect([it.sheet(), told()]).toEqual(['null', true]);
    it.again({ sheet: false });
    expect([it.sheet(), told()]).toEqual(['off', false]);
    it.again({ sheet: true, touch: false });
    expect([it.sheet(), told()]).toEqual(['off', false]);
  });
});

test('"How we know this" is about the open spot, else the land last pointed at, else the middle of the view', () => {
  const it = page({});
  expect(it.text('how')).toBe('1,2');
  it.again({ place: IN_CORNER });
  expect(it.text('how')).toBe('1,2');
  it.again({ place: CLEAR, shelter: CLEAR });
  expect(it.text('how')).toBe('1,2');
  it.again({ shelter: null, framed: true });
  expect(it.text('how')).toBe('33,44');
  it.again({ place: null });
  expect(it.text('how')).toBe('33,44');
  it.click(PLACE_CLICK);
  expect(it.text('how')).toBe('10,20');
});

test('what was recorded of their group is fetched when a person is opened, only if asked for', () => {
  page({ theirgroup: true }, PLACE_CLICK);
  page({}, PERSON_CLICK);
  expect(loadGroups).not.toHaveBeenCalled();
  page({ theirgroup: true }, PERSON_CLICK);
  expect(loadGroups).toHaveBeenCalledTimes(1);
});
