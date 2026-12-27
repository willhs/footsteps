import { AT_REST, LONGEST_FRAME_S, PAN_PX_PER_S, REST_PX_PER_S, isPanKey, stepPan, type PanVelocity } from './keyboardPan';

const VIEW = { longitude: 0, latitude: 0, zoom: 5 };
const PX_PER_DEG = (512 * 2 ** VIEW.zoom) / 360;
const FRAME_S = 1 / 60;

const keys = (...held: string[]) => ({ held: new Set(held), fast: false });
const speed = ({ x, y }: PanVelocity) => Math.hypot(x, y);

/** Hold the same keys for a number of frames. */
function run(input: ReturnType<typeof keys>, frames: number, seconds = FRAME_S, from: { view: typeof VIEW; velocity: PanVelocity } = { view: VIEW, velocity: AT_REST }) {
  let state = { ...from, resting: false };
  for (let i = 0; i < frames; i++) state = stepPan(state, input, seconds);
  return state;
}

/** Long enough (2 s) to reach full speed. */
const FULL = 120;

describe('stepPan', () => {
  it.each([
    ['KeyW', 0, 1],
    ['KeyA', -1, 0],
    ['KeyS', 0, -1],
    ['KeyD', 1, 0],
  ])('%s goes its own way', (code, lon, lat) => {
    const { view } = run(keys(code), 10);
    expect(Math.sign(view.longitude)).toBe(lon);
    expect(Math.sign(view.latitude) || 0).toBe(lat);
  });

  it('eases in to 650 px a second', () => {
    // After one easing time (0.12 s) the speed is 1 - 1/e of the way there.
    expect(speed(run(keys('KeyD'), 12, 0.01).velocity)).toBeCloseTo(650 * (1 - Math.exp(-1)), 6);
    expect(speed(run(keys('KeyD'), FULL).velocity)).toBeCloseTo(650, 3);
  });

  it('two keys at once are no faster than one', () => {
    const { velocity } = run(keys('KeyD', 'KeyS'), FULL);
    expect(speed(velocity)).toBeCloseTo(PAN_PX_PER_S, 3);
    expect(velocity.x).toBeCloseTo(velocity.y, 10);
  });

  it('opposite keys cancel', () => {
    expect(run(keys('KeyA', 'KeyD'), FULL).view).toEqual(VIEW);
  });

  it('Shift is 2.5 times faster', () => {
    const slow = run(keys('KeyD'), 30).view.longitude;
    expect(run({ ...keys('KeyD'), fast: true }, 30).view.longitude / slow).toBeCloseTo(2.5, 10);
  });

  it('moves by screen pixels: half the degrees one zoom closer, and fewer degrees of latitude towards the poles', () => {
    const steady = { x: PAN_PX_PER_S, y: 0 };
    const east = (zoom: number) => stepPan({ view: { ...VIEW, zoom }, velocity: steady }, keys('KeyD'), FRAME_S).view.longitude;
    expect(east(5) * PX_PER_DEG).toBeCloseTo(PAN_PX_PER_S * FRAME_S, 10);
    expect(east(6)).toBeCloseTo(east(5) / 2, 10);

    const north = (latitude: number) =>
      stepPan({ view: { ...VIEW, latitude }, velocity: { x: 0, y: -PAN_PX_PER_S } }, keys('KeyW'), FRAME_S).view.latitude - latitude;
    expect(north(0) * PX_PER_DEG).toBeCloseTo(PAN_PX_PER_S * FRAME_S, 10);
    expect(north(60)).toBeCloseTo(north(0) / 2, 10);
  });

  it('keeps the rest of the view', () => {
    const view = { ...VIEW, pitch: 40, bearing: 15 };
    expect(stepPan({ view, velocity: AT_REST }, keys('KeyD'), FRAME_S).view).toMatchObject({ zoom: 5, pitch: 40, bearing: 15 });
  });

  it('glides on after the last key, then comes to rest', () => {
    let state = run(keys('KeyD'), FULL);
    let frames = 0;
    while (!state.resting && frames < FULL) {
      const next = stepPan(state, keys(), FRAME_S);
      if (next.resting) expect(next.view).toBe(state.view);
      else expect(next.view.longitude).toBeGreaterThan(state.view.longitude);
      state = next;
      frames++;
    }
    expect(state).toMatchObject({ resting: true, velocity: AT_REST });
    // 0.12 s × ln(650 / 5) = 0.58 s to slow to 5 px a second.
    expect(frames).toBe(Math.ceil((0.12 * Math.log(650 / 5)) / FRAME_S));
  });

  it('rests just under 5 px a second, not just over', () => {
    const slowing = (x: number) => stepPan({ view: VIEW, velocity: { x, y: 0 } }, keys(), 0).resting;
    expect(slowing(REST_PX_PER_S - 0.01)).toBe(true);
    expect(slowing(REST_PX_PER_S + 0.01)).toBe(false);
    expect(REST_PX_PER_S).toBe(5);
  });

  it('does not rest while a key is held, however slow', () => {
    expect(stepPan({ view: VIEW, velocity: AT_REST }, keys('KeyD'), 0.0001).resting).toBe(false);
  });

  it('counts a long frame as 0.05 s', () => {
    const after = (seconds: number) => stepPan({ view: VIEW, velocity: AT_REST }, keys('KeyD'), seconds);
    expect(LONGEST_FRAME_S).toBe(0.05);
    expect(after(3)).toEqual(after(0.05));
    expect(after(0.049).view.longitude).toBeLessThan(after(0.05).view.longitude);
  });

  it('a second of D goes as far at 30 frames a second as at 60, within 1.5%', () => {
    // Each frame moves at its closing speed, so easing in overshoots by half a frame at full speed: 650/60 px at 30 fps and 650/120 at 60,
    // a gap of 5.4 px in about 577, which is 0.9%.
    const TOLERANCE = 0.015;
    const at30 = run(keys('KeyD'), 30, 1 / 30).view.longitude;
    const at60 = run(keys('KeyD'), 60, 1 / 60).view.longitude;
    expect(at60 * PX_PER_DEG).toBeGreaterThan(500);
    expect(Math.abs(at30 / at60 - 1)).toBeLessThan(TOLERANCE);
  });
});

it('only W, A, S and D pan', () => {
  expect(['KeyW', 'KeyA', 'KeyS', 'KeyD'].every(isPanKey)).toBe(true);
  expect(['ArrowRight', 'KeyE', 'ShiftLeft', ''].some(isPanKey)).toBe(false);
});
