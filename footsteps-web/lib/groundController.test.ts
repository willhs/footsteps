// A drag on the lifted close-up keeps the ground under the cursor (it moved ~9x further at zoom 20 over hills).
import { WebMercatorViewport } from '@deck.gl/core';
import { GroundMapController, lngLatAtHeight, panOnPlane } from './groundController';

const SIZE = { width: 1200, height: 800 };
const ZOOM_CLOSEST = 20;
/** 500 m hills drawn 1.6x tall: the camera is lifted ~800 m (useGroundLift). */
const LIFT_M = 800;
const GRAB: [number, number] = [600, 400];
const DROP: [number, number] = [700, 450];

function view(longitude: number, latitude: number) {
  return new WebMercatorViewport({ ...SIZE, longitude, latitude, zoom: ZOOM_CLOSEST, pitch: 0, bearing: 0, position: [0, 0, LIFT_M] });
}

test('the ground grabbed on the lifted plane ends up under the cursor', () => {
  const before = view(32.6, 25.7);
  const grabbed = lngLatAtHeight(before, GRAB, LIFT_M);
  const moved = panOnPlane(before, grabbed, DROP, LIFT_M);
  const after = view(moved.longitude, moved.latitude);
  const [x, y] = after.project([grabbed[0], grabbed[1], LIFT_M]);
  expect(x).toBeCloseTo(DROP[0], 1);
  expect(y).toBeCloseTo(DROP[1], 1);
});

test('grabbing at sea level instead moves the drawn ground several times further than the cursor (the bug)', () => {
  const before = view(32.6, 25.7);
  const grabbed = before.unproject(GRAB) as [number, number]; // sea level, as MapController does
  const moved = before.panByPosition(grabbed, DROP);
  const after = view(moved.longitude as number, moved.latitude as number);
  const ground = lngLatAtHeight(before, GRAB, LIFT_M);
  const [x] = after.project([ground[0], ground[1], LIFT_M]);
  expect(x - GRAB[0]).toBeGreaterThan(3 * (DROP[0] - GRAB[0]));
});

test('the controller drags the lifted close-up by the cursor, and leaves an unlifted map to deck.gl', () => {
  const makeViewport = (props: ConstructorParameters<typeof WebMercatorViewport>[0]) => new WebMercatorViewport(props);
  const controller = new GroundMapController({ makeViewport, eventManager: { on() {}, off() {} }, onViewStateChange() {}, onStateChange() {} } as never);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const State = (controller as any).ControllerState;
  const props = { ...SIZE, longitude: 32.6, latitude: 25.7, zoom: ZOOM_CLOSEST, pitch: 0, bearing: 0, maxZoom: 22, minZoom: 0, maxPitch: 60, minPitch: 0 };
  const dragged = (position: number[]) => new State({ makeViewport, ...props, position }).panStart({ pos: GRAB }).pan({ pos: DROP }).getViewportProps();

  const lifted = dragged([0, 0, LIFT_M]);
  const grabbed = lngLatAtHeight(view(props.longitude, props.latitude), GRAB, LIFT_M);
  const [x, y] = view(lifted.longitude, lifted.latitude).project([grabbed[0], grabbed[1], LIFT_M]);
  expect(x).toBeCloseTo(DROP[0], 1);
  expect(y).toBeCloseTo(DROP[1], 1);

  const flat = dragged([0, 0, 0]);
  const expected = new WebMercatorViewport({ ...props }).panByPosition(new WebMercatorViewport({ ...props }).unproject(GRAB) as [number, number], DROP);
  expect(flat.longitude).toBeCloseTo(expected.longitude as number, 9);
  expect(flat.latitude).toBeCloseTo(expected.latitude as number, 9);
});
