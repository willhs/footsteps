import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { MOMENTS } from '@/lib/moments';
import { OVERVIEW_SCALE } from '@/lib/timeScale';
import TimeNavigator from './TimeNavigator';
import { TRACK_WIDTH, pointer, stubTimeControlDom } from './timeControls.testkit';

const [toba] = MOMENTS;
const x = (year: number) => OVERVIEW_SCALE.posAt(year) * TRACK_WIDTH;

beforeAll(stubTimeControlDom);

function show(start: number) {
  function Bar() {
    const [time, setTime] = useState(start);
    return <TimeNavigator time={time} onChange={setTime} />;
  }
  render(<Bar />);
  const slider = screen.getByRole('slider', { name: 'Time' });
  return {
    slider,
    overview: screen.getByTestId('time-overview'),
    detail: screen.getByTestId('time-detail'),
    year: () => Number(slider.getAttribute('aria-valuenow')),
    note: () => screen.queryByTestId('moment-note'),
  };
}

describe('the old navigator, on the same idea of time', () => {
  it('stops at the ends when the overview is dragged past them', () => {
    const { overview, year } = show(1000);
    pointer(overview, 'down', { x: TRACK_WIDTH / 2 });
    pointer(overview, 'move', { x: TRACK_WIDTH + 200 });
    expect(year()).toBe(2025);
    pointer(overview, 'move', { x: -200 });
    expect(year()).toBe(-100000);
  });

  it('keeps a moment that a finger wobbled on, and drops its note on leaving it', () => {
    const { slider, overview, year, note } = show(1000);
    pointer(overview, 'down', { x: x(toba.year) });
    pointer(overview, 'move', { x: x(toba.year) + 2 });
    pointer(overview, 'up', { x: x(toba.year) + 2 });
    expect(year()).toBe(toba.year);
    expect(note()).toHaveTextContent(toba.label);
    fireEvent.keyDown(slider, { key: 'End' });
    expect(note()).toBeNull();
  });

  it('drops a hovered note when a mouse presses and drags away from the moment', () => {
    const { slider, overview, year, note } = show(1000);
    pointer(overview, 'move', { x: x(toba.year), type: 'mouse' });
    expect(note()).toHaveTextContent(toba.label);
    pointer(overview, 'down', { x: x(toba.year), type: 'mouse' });
    pointer(overview, 'move', { x: x(1826), type: 'mouse' });
    expect(year()).toBeCloseTo(1826, -1);
    expect(note()).toBeNull();
    pointer(overview, 'up', { x: x(1826), type: 'mouse' });
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(note()).toBeNull();
  });

  it("takes the time bar's keys, landing on round years", () => {
    const { slider, year } = show(1500);
    const press = (key: string) => {
      fireEvent.keyDown(slider, { key });
      return year();
    };
    const down = press('ArrowDown');
    expect(down).toBeLessThan(1500);
    expect(press('ArrowUp')).toBe(1500);
    expect(press('PageDown')).toBeLessThan(down);
    expect(press('Home')).toBe(-100000);
    expect(Math.abs(press('ArrowRight') % 1000)).toBe(0);
  });

  it("leaves the browser's shortcuts alone, and ignores a right click", () => {
    const { slider, overview, detail, year } = show(1500);
    expect(fireEvent.keyDown(slider, { key: '-', ctrlKey: true })).toBe(true); // not prevented: the page zooms
    expect(fireEvent.keyDown(slider, { key: 'ArrowLeft', altKey: true })).toBe(true);
    pointer(overview, 'down', { x: 20, button: 2, type: 'mouse' });
    pointer(detail, 'down', { x: 20, button: 2, type: 'mouse' });
    pointer(detail, 'move', { x: 200, type: 'mouse' });
    expect(year()).toBe(1500);
  });

  it('keeps each strip with the first finger when a second lands', () => {
    const { overview, detail, year } = show(1500);
    pointer(detail, 'down', { x: 100, id: 1 });
    pointer(detail, 'down', { x: 300, id: 2 });
    pointer(detail, 'move', { x: 350, id: 2 });
    expect(year()).toBe(1500);
    pointer(detail, 'move', { x: 120, id: 1 });
    const panned = year();
    expect(panned).toBeLessThan(1500);
    pointer(detail, 'up', { x: 350, id: 2 });
    pointer(detail, 'move', { x: 140, id: 1 });
    expect(year()).toBeLessThan(panned);
    pointer(detail, 'up', { x: 140, id: 1 });
    pointer(overview, 'down', { x: 180, id: 3 });
    const held = year();
    pointer(overview, 'down', { x: 20, id: 4 });
    pointer(overview, 'move', { x: 20, id: 4 });
    expect(year()).toBe(held);
  });

  it('still draws the detail window when zoomed fully out at today, where it reaches past the end', () => {
    const drawn: unknown[] = [];
    const context = new Proxy({}, { get: (_, key) => (key === 'measureText' ? () => ({ width: 10 }) : (...args: unknown[]) => drawn.push(...args)) });
    const canvas = jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
    const { slider } = show(2025);
    for (let i = 0; i < 6; i++) fireEvent.keyDown(slider, { key: '-' });
    expect(drawn.length).toBeGreaterThan(100);
    expect(drawn.filter((arg) => Number.isNaN(arg))).toEqual([]);
    canvas.mockRestore();
  });

  it('says to a screen reader what the screen says', () => {
    const { slider } = show(-12345);
    expect(slider).toHaveAttribute('aria-valuetext', '14,400 years ago, 12,300 BCE, modelled');
  });
});
