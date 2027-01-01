import { act, renderHook } from '@testing-library/react';
import useGlobeViewState from './useGlobeViewState';

// The wiring only: which keys and flags reach the map. The figures are in lib/viewLimits.test.ts and lib/keyboardPan.test.ts.

const ZOOM = 5;
const START = { longitude: 10, latitude: 20, zoom: ZOOM };
const PX_PER_DEG = (512 * 2 ** ZOOM) / 360;

const wait = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
const press = (code: string, init: KeyboardEventInit = {}, target: EventTarget = window) => {
  const event = new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true, ...init });
  act(() => { target.dispatchEvent(event); });
  return event;
};
const release = (code: string, init: KeyboardEventInit = {}) =>
  act(() => { window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true, ...init })); });

function mount() {
  const hook = renderHook(() => useGlobeViewState());
  const view = () => hook.result.current.viewState;
  /** Screen pixels moved east since the start. */
  const east = () => (view().longitude - START.longitude) * PX_PER_DEG;
  return { ...hook, view, east, flags: () => [hook.result.current.isZooming, hook.result.current.isPanning] };
}

beforeEach(() => {
  jest.useFakeTimers();
  window.history.replaceState(null, '', `/?lon=${START.longitude}&lat=${START.latitude}&zoom=${ZOOM}`);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  document.body.innerHTML = '';
  window.history.replaceState(null, '', '/');
});

describe('moving the map', () => {
  it('starts at the view in the address', () => {
    expect(mount().view()).toEqual({ ...START, pitch: 0, bearing: 0 });
  });

  it('holds a new view to the limits', () => {
    const { result, view } = mount();
    act(() => result.current.onViewStateChange({ viewState: { longitude: 300, latitude: -90, zoom: 25 } }));
    expect(view()).toEqual({ longitude: 180, latitude: -85, zoom: 20, pitch: 0, bearing: 0 });
  });

  it('says it is panning for 600 ms after the last pan', () => {
    const { result, flags } = mount();
    act(() => result.current.onViewStateChange({ viewState: { ...START, longitude: 12 } }));
    expect(flags()).toEqual([false, true]);
    wait(599);
    expect(flags()).toEqual([false, true]);
    wait(1);
    expect(flags()).toEqual([false, false]);
  });

  it('says it is zooming for 800 ms, and a pan in that time is part of the zoom', () => {
    const { result, flags } = mount();
    act(() => result.current.onViewStateChange({ viewState: { ...START, zoom: 6 } }));
    expect(flags()).toEqual([true, false]);
    act(() => result.current.onViewStateChange({ viewState: { ...START, zoom: 6, longitude: 12 } }));
    expect(flags()).toEqual([true, false]);
    wait(799);
    expect(flags()).toEqual([true, false]);
    wait(1);
    expect(flags()).toEqual([false, false]);
  });
});

describe('the WASD keys', () => {
  it.each([
    ['KeyW', 0, 1],
    ['KeyA', -1, 0],
    ['KeyS', 0, -1],
    ['KeyD', 1, 0],
  ])('%s moves the map its own way, and the page does not see the key', (code, lon, lat) => {
    const { view, flags } = mount();
    const event = press(code);
    wait(300);
    expect(event.defaultPrevented).toBe(true);
    expect(Math.sign(view().longitude - START.longitude)).toBe(lon);
    expect(Math.sign(view().latitude - START.latitude)).toBe(lat);
    expect(flags()).toEqual([false, true]);
  });

  it('Shift held with the key moves further', () => {
    const slow = mount();
    press('KeyD');
    wait(500);
    slow.unmount();
    const fast = mount();
    press('KeyD', { shiftKey: true });
    wait(500);
    expect(fast.east() / slow.east()).toBeCloseTo(2.5, 1); // the first frame's length differs between the two
  });

  it('Shift pressed or let go in the middle of a pan changes the speed', () => {
    const { east } = mount();
    const over = (ms: number) => { const from = east(); wait(ms); return east() - from; };
    press('KeyD');
    wait(1000);
    const walk = over(160);
    press('ShiftLeft', { shiftKey: true });
    wait(1000);
    expect(over(160) / walk).toBeCloseTo(2.5, 1);
    release('ShiftLeft');
    wait(1000);
    expect(over(160) / walk).toBeCloseTo(1, 1);
  });

  it('other keys do nothing', () => {
    const { view } = mount();
    const event = press('ArrowRight');
    wait(500);
    expect(event.defaultPrevented).toBe(false);
    expect(view()).toMatchObject(START);
  });

  it.each(['input', 'textarea', 'select', 'editable element'])('a key typed in an %s does nothing', (kind) => {
    const { view } = mount();
    const el = document.createElement(kind === 'editable element' ? 'div' : kind);
    // jsdom has no isContentEditable, so it is set by hand: this trusts the browser to answer it for contenteditable.
    if (kind === 'editable element') Object.defineProperty(el, 'isContentEditable', { value: true });
    document.body.appendChild(el);
    const event = press('KeyD', {}, el);
    wait(500);
    expect(event.defaultPrevented).toBe(false);
    expect(view()).toMatchObject(START);
  });

  it('a key pressed on an ordinary element moves the map', () => {
    const { east } = mount();
    const el = document.body.appendChild(document.createElement('div'));
    press('KeyD', {}, el);
    wait(500);
    expect(east()).toBeGreaterThan(0);
  });

  it.each(['metaKey', 'ctrlKey', 'altKey'])('a shortcut (%s) does nothing', (modifier) => {
    const { view } = mount();
    const event = press('KeyD', { [modifier]: true });
    wait(500);
    expect(event.defaultPrevented).toBe(false);
    expect(view()).toMatchObject(START);
  });

  it('a quick tap still moves, as far as a 180 ms hold, then stops', () => {
    const { east, view } = mount();
    press('KeyD');
    wait(10);
    release('KeyD');
    wait(2000);
    const HOLD_PX = 650 * 0.18; // easing in and easing out cancel, so the distance is speed × time held
    expect(Math.abs(east() - HOLD_PX)).toBeLessThan(HOLD_PX * 0.15); // one 16 ms frame either way, and the cut at rest
    const stopped = view();
    wait(1000);
    expect(view()).toBe(stopped);
  });

  it('a longer hold ends when the key comes up', () => {
    const { east } = mount();
    press('KeyD');
    wait(500);
    release('KeyD');
    wait(2000);
    expect(Math.abs(east() - 650 * 0.5)).toBeLessThan(650 * 0.5 * 0.05);
  });

  it('a tap does not cut short a second press', () => {
    const { east } = mount();
    press('KeyD');
    wait(50);
    release('KeyD');
    wait(50);
    press('KeyD');
    wait(900);
    const before = east();
    wait(160);
    expect(east() - before).toBeCloseTo(650 * 0.16, 0);
  });

  it("the computer's own key repeats do not restart a hold", () => {
    const { view } = mount();
    press('KeyD');
    wait(500);
    press('KeyD', { repeat: true });
    release('KeyD');
    wait(100);
    const afterRepeat = view().longitude;
    wait(80);
    // Released at once: it is already slowing. Counted as a new tap, it would still be at full speed here (52 px in 80 ms).
    expect((view().longitude - afterRepeat) * PX_PER_DEG).toBeLessThan(52 / 2);
  });

  it('leaving the window lets go of the keys', () => {
    const { view } = mount();
    press('KeyD');
    press('KeyS');
    wait(500);
    act(() => { window.dispatchEvent(new Event('blur')); });
    wait(2000);
    const stopped = view();
    expect(stopped.longitude).toBeGreaterThan(START.longitude);
    wait(1000);
    expect(view()).toBe(stopped);
  });

  it('Cmd lets go of the keys, as macOS sends no key-up for a letter released while it is held', () => {
    const { view } = mount();
    press('KeyD');
    wait(500);
    press('MetaLeft', { key: 'Meta', metaKey: true });
    // D comes up here, unheard.
    release('MetaLeft', { key: 'Meta' });
    wait(2000);
    const stopped = view();
    wait(1000);
    expect(view()).toBe(stopped);
  });

  it('a letter still held after Cmd goes on moving, by its own key repeats', () => {
    const { east } = mount();
    press('KeyD');
    wait(500);
    press('MetaLeft', { key: 'Meta', metaKey: true });
    release('MetaLeft', { key: 'Meta' });
    wait(2000);
    const from = east();
    press('KeyD', { repeat: true });
    wait(500);
    expect(east()).toBeGreaterThan(from);
  });

  it('unmounting removes the listeners and stops the frames', () => {
    const added = jest.spyOn(window, 'addEventListener');
    const removed = jest.spyOn(window, 'removeEventListener');
    const frames = jest.spyOn(window, 'requestAnimationFrame');
    const { unmount } = mount();
    press('KeyD');
    wait(200);
    expect(frames).toHaveBeenCalled();
    unmount();
    const ours = added.mock.calls.filter(([type]) => ['keydown', 'keyup', 'blur'].includes(type));
    expect(ours.map(([type]) => type).sort()).toEqual(['blur', 'keydown', 'keyup']);
    ours.forEach(([type, listener]) => expect(removed).toHaveBeenCalledWith(type, listener));
    frames.mockClear();
    wait(500);
    press('KeyD');
    wait(500);
    expect(frames).not.toHaveBeenCalled();
  });
});
