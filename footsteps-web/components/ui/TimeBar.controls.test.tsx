import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { MOMENTS } from '@/lib/moments';
import { posAt, timeAt } from '@/lib/timeScale';
import TimeBar from './TimeBar';
import { TRACK_WIDTH, pointer, stubTimeControlDom } from './timeControls.testkit';

const [toba, outOfAfrica, sahul] = MOMENTS;
const x = (year: number) => posAt(year) * TRACK_WIDTH;

beforeAll(stubTimeControlDom);

function show(start: number) {
  function Bar() {
    const [time, setTime] = useState(start);
    return <TimeBar time={time} onChange={setTime} />;
  }
  render(<Bar />);
  const slider = screen.getByRole('slider', { name: 'Time' });
  return {
    slider,
    canvas: screen.getByTestId('time-bar'),
    year: () => Number(slider.getAttribute('aria-valuenow')),
    note: () => screen.queryByTestId('moment-note'),
  };
}

describe('the time bar by touch and mouse', () => {
  it('stops at the ends when dragged past them, and comes back', () => {
    const { canvas, year } = show(1000);
    pointer(canvas, 'down', { x: x(1000) });
    pointer(canvas, 'move', { x: TRACK_WIDTH + 200 });
    expect(year()).toBe(2025);
    pointer(canvas, 'move', { x: -200 });
    expect(year()).toBe(-100000);
    pointer(canvas, 'move', { x: TRACK_WIDTH / 2 });
    expect(year()).toBe(Math.round(timeAt(0.5)));
  });

  it('keeps a moment that a finger wobbled on', () => {
    const { canvas, year, note } = show(1000);
    pointer(canvas, 'down', { x: x(toba.year), y: 4 });
    pointer(canvas, 'move', { x: x(toba.year) + 2, y: 4 });
    pointer(canvas, 'up', { x: x(toba.year) + 2, y: 4 });
    expect(year()).toBe(toba.year);
    expect(note()).toHaveTextContent(toba.label);
  });

  it('goes to a marker pressed right beside the needle', () => {
    const { canvas, year } = show(outOfAfrica.year);
    pointer(canvas, 'down', { x: x(sahul.year), y: 4 });
    expect(year()).toBe(sahul.year);
  });

  it('keeps the needle with the first finger when a second lands', () => {
    const { canvas, year } = show(1000);
    pointer(canvas, 'down', { x: 180, id: 1 });
    const held = year();
    pointer(canvas, 'down', { x: 20, id: 2 });
    pointer(canvas, 'move', { x: 40, id: 2 });
    pointer(canvas, 'up', { x: 40, id: 2 });
    expect(year()).toBe(held);
    pointer(canvas, 'move', { x: 240, id: 1 });
    expect(year()).toBeGreaterThan(held);
    pointer(canvas, 'up', { x: 240, id: 1 });
    pointer(canvas, 'down', { x: 340, id: 3 });
    expect(year()).toBe(Math.round(timeAt(340 / TRACK_WIDTH)));
  });

  it('names under the mouse the year a click there reads, to the hundred in modelled time', () => {
    const words: string[] = [];
    const context = new Proxy(
      {},
      { get: (_, key) => (key === 'measureText' ? () => ({ width: 10 }) : (first: unknown) => key === 'fillText' && words.push(String(first))) },
    );
    const spy = jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
    const width = jest.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(TRACK_WIDTH); // jsdom says 0
    const { canvas } = show(1000);
    pointer(canvas, 'move', { x: x(-31361), type: 'mouse' });
    expect(words).toContain('31,400 BCE · modelled');
    width.mockRestore();
    spy.mockRestore();
  });
});

describe('the time bar by keyboard', () => {
  it('steps on for as long as an arrow is held, and stops at the end', () => {
    const { slider, year } = show(1500);
    for (let i = 0; i < 5; i++) fireEvent.keyDown(slider, { key: 'ArrowRight', repeat: i > 0 });
    expect(year()).toBe(1600);
    for (let i = 0; i < 60; i++) fireEvent.keyDown(slider, { key: 'ArrowRight', repeat: true });
    expect(year()).toBe(2025);
  });

  it("leaves Alt+Left to the browser's Back", () => {
    const { slider, year } = show(1500);
    expect(fireEvent.keyDown(slider, { key: 'ArrowLeft', altKey: true })).toBe(true); // not prevented
    expect(year()).toBe(1500);
  });

  it('goes to a typed year on Enter, and takes the focus back', () => {
    const { slider, year } = show(1500);
    fireEvent.keyDown(slider, { key: 'Enter' });
    fireEvent.change(screen.getByLabelText('Go to year'), { target: { value: '500 BCE' } });
    fireEvent.keyDown(screen.getByLabelText('Go to year'), { key: 'Enter' });
    expect(year()).toBe(-500);
    expect(screen.queryByLabelText('Go to year')).toBeNull();
    expect(slider).toHaveFocus();
  });

  it('cancels a typed year on Escape', () => {
    const { slider, year } = show(1500);
    fireEvent.keyDown(slider, { key: 'Enter' });
    fireEvent.change(screen.getByLabelText('Go to year'), { target: { value: '500 BCE' } });
    fireEvent.keyDown(screen.getByLabelText('Go to year'), { key: 'Escape' });
    expect(year()).toBe(1500);
    expect(screen.queryByLabelText('Go to year')).toBeNull();
    expect(slider).toHaveFocus();
  });

  it('takes a typed year when the focus moves on, without pulling it back', () => {
    const { slider, year } = show(1500);
    fireEvent.click(screen.getByTestId('year-label'));
    fireEvent.change(screen.getByLabelText('Go to year'), { target: { value: '1347' } });
    fireEvent.blur(screen.getByLabelText('Go to year'));
    expect(year()).toBe(1347);
    expect(slider).not.toHaveFocus();
  });
});
