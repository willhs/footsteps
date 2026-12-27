import { WebMercatorViewport } from '@deck.gl/core';
import { GroundMapController } from './groundController';
import { REACH_PX, type MarkSet } from './zoomMarks';

const SIZE = { width: 1200, height: 800 };
const POINTER: [number, number] = [500, 300];
/** One wheel turn (lib/groundController.ts gets deck.gl's scale for it). */
const TURN = 1.15;

type Props = { longitude: number; latitude: number; zoom: number; position?: number[] };
const viewport = (props: Props) => new WebMercatorViewport({ ...SIZE, pitch: 0, bearing: 0, ...props });
const START: Props = { longitude: 10, latitude: 45, zoom: 4 };
const marksAt = (places: [number, number][], shown = () => true): MarkSet => ({ count: places.length, at: places.flat(), place: (i) => places[i], shown });

function zoomer(marks: () => MarkSet[]) {
  const makeViewport = (props: ConstructorParameters<typeof WebMercatorViewport>[0]) => new WebMercatorViewport(props);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const controller = new GroundMapController({ makeViewport, eventManager: { on() {}, off() {} }, onViewStateChange() {}, onStateChange() {} } as never) as any;
  controller.props = { marks };
  const state = (props: Props) => new controller.ControllerState({ makeViewport, ...SIZE, maxZoom: 20, minZoom: 0, ...props });
  const turns = (from: Props, n: number, pos = POINTER, scale = TURN): Props => {
    let at = from;
    for (let i = 0; i < n; i++) at = state(at).zoom({ pos, scale }).getViewportProps();
    return at;
  };
  return { state, turns };
}
const near = (dx: number, dy: number, view = START) => viewport(view).unproject([POINTER[0] + dx, POINTER[1] + dy]) as [number, number];

test('a mark beside the pointer stays exactly where it is on the screen, through many zoom levels', () => {
  const mark = near(9, -6);
  const { turns } = zoomer(() => [marksAt([mark])]);
  for (const position of [[0, 0, 0], [0, 0, 800]]) {
    const end = turns({ ...START, position }, 40);
    expect(end.zoom).toBeGreaterThan(11);
    const height = position[2];
    const [x, y] = viewport({ ...end, position }).project([...mark, height]);
    const [x0, y0] = viewport({ ...START, position }).project([...mark, height]);
    expect(x).toBeCloseTo(x0, 1);
    expect(y).toBeCloseTo(y0, 1);
  }
});

test('with no mark near, or zooming out, the zoom is about the pointer as before', () => {
  const far = zoomer(() => [marksAt([near(REACH_PX + 15, 0)])]);
  const under = near(0, 0);
  const [x, y] = viewport(far.turns(START, 10)).project(under);
  expect([x, y].map(Math.round)).toEqual(POINTER);
  const beside = zoomer(() => [marksAt([near(9, -6)])]);
  const [ox, oy] = viewport(beside.turns(START, 5, POINTER, 1 / TURN)).project(under);
  expect([ox, oy].map(Math.round)).toEqual(POINTER);
});

test('a mark that appears nearer on the way in does not take over; moving the pointer to it does', () => {
  const first = near(12, 0);
  const places: [number, number][] = [first];
  const { turns } = zoomer(() => [marksAt(places)]);
  const middle = turns(START, 8);
  const late = near(-3, 0, middle);
  places.push(late);
  const end = turns(middle, 8);
  expect(viewport(end).project(first)[0]).toBeCloseTo(POINTER[0] + 12, 1);
  const pointer: [number, number] = [viewport(end).project(late)[0], viewport(end).project(late)[1]];
  const after = turns(end, 8, pointer);
  expect(viewport(after).project(late)[0]).toBeCloseTo(pointer[0], 1);
});

test('marks that are not drawn are passed over', () => {
  const { turns } = zoomer(() => [marksAt([near(9, -6)], () => false)]);
  const [x] = viewport(turns(START, 10)).project(near(0, 0));
  expect(Math.round(x)).toBe(POINTER[0]);
});

test('a pinch keeps the mark it began beside, with no jump when the fingers land', () => {
  const mark = near(10, 8);
  const { state } = zoomer(() => [marksAt([mark])]);
  const pinch = state(START).zoomStart({ pos: POINTER });
  const still = pinch.zoom({ pos: POINTER, scale: 1 }).getViewportProps();
  expect(still.longitude).toBeCloseTo(START.longitude, 6);
  const end = pinch.zoom({ pos: POINTER, scale: 8 }).getViewportProps();
  const [x, y] = viewport(end).project(mark);
  expect(x).toBeCloseTo(POINTER[0] + 10, 1);
  expect(y).toBeCloseTo(POINTER[1] + 8, 1);
});
