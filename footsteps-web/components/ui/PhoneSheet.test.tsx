import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import PhoneSheet from './PhoneSheet';

const handle = () => screen.getByTestId('sheet-handle');
const snap = () => screen.getByTestId('phone-sheet').getAttribute('data-snap');

/** jsdom has no PointerEvent: a mouse event at a height. */
const pointer = (type: 'pointerdown' | 'pointerup', clientY: number) => act(() => void handle().dispatchEvent(new MouseEvent(type, { bubbles: true, clientY })));
/** A drag as a browser sends it: down, up, then a click on the same button. */
const drag = (from: number, to: number) => {
  pointer('pointerdown', from);
  pointer('pointerup', to);
  fireEvent.click(handle());
};

describe('phone sheet', () => {
  it("shows a place's first lines and half of a person, dropping again when they close", () => {
    const { rerender } = render(<PhoneSheet on card={null}>legend</PhoneSheet>);
    expect(snap()).toBe('peek');
    rerender(<PhoneSheet on card="rome">card</PhoneSheet>);
    expect(snap()).toBe('peek');
    rerender(<PhoneSheet on tall card="anna">card</PhoneSheet>);
    expect(snap()).toBe('half');
    rerender(<PhoneSheet on card={null}>legend</PhoneSheet>);
    expect(snap()).toBe('peek');
  });

  it('a tap goes up a height; a drag moves the way it went, once', () => {
    render(<PhoneSheet on card={null}>legend</PhoneSheet>);
    drag(700, 700);
    expect(snap()).toBe('half');
    drag(500, 300);
    expect(snap()).toBe('full');
    drag(100, 400);
    expect(snap()).toBe('half');
  });

  it('works from a keyboard: a click with no pointer', () => {
    render(<PhoneSheet on card={null}>legend</PhoneSheet>);
    fireEvent.click(handle());
    fireEvent.click(handle());
    expect(snap()).toBe('full');
  });
});
