import '@testing-library/jest-dom';
import { act, render, screen } from '@testing-library/react';
import TouchTitles from './TouchTitles';

/** jsdom has no PointerEvent: a mouse event carrying the pointer's type. */
function pointer(el: Element, type: 'pointerdown' | 'pointerup', pointerType: string, x = 0, y = 0) {
  const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  act(() => void el.dispatchEvent(event));
}
const tap = (el: Element, pointerType = 'touch', dx = 0) => {
  pointer(el, 'pointerdown', pointerType);
  pointer(el, 'pointerup', pointerType, dx);
};

function page() {
  render(
    <>
      <TouchTitles />
      <span title="Why this is modelled">
        <b>modelled</b>
      </span>
      <button type="button" title="Flat map">
        Map
      </button>
      <div role="slider" aria-valuenow={0} title="Drag the sun round">
        10:30
      </div>
      <p>plain</p>
    </>,
  );
}
const note = () => screen.queryByTestId('touch-title');

describe('title explanations by touch', () => {
  beforeEach(page);

  it('a tap shows the title, from inside the titled element too, and the next tap puts it away', () => {
    tap(screen.getByText('modelled'));
    expect(note()).toHaveTextContent('Why this is modelled');
    tap(screen.getByText('plain'));
    expect(note()).not.toBeInTheDocument();
  });

  it('a mouse keeps its own tooltip', () => {
    tap(screen.getByText('modelled'), 'mouse');
    expect(note()).not.toBeInTheDocument();
  });

  it('a button does its job instead', () => {
    tap(screen.getByText('Map'));
    expect(note()).not.toBeInTheDocument();
  });

  it('a scroll is not a tap, but dragging the dial explains it', () => {
    tap(screen.getByText('modelled'), 'touch', 60);
    expect(note()).not.toBeInTheDocument();
    tap(screen.getByRole('slider'), 'touch', 60);
    expect(note()).toHaveTextContent('Drag the sun round');
  });
});
