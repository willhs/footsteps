import { act, fireEvent } from '@testing-library/react';

/** What jsdom lacks for the time controls: layout, pointer capture, a canvas and a motion preference. */
export const TRACK_WIDTH = 356; // the bar on a 390 px phone

export function stubTimeControlDom() {
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  HTMLCanvasElement.prototype.getContext = () => null;
  HTMLElement.prototype.setPointerCapture = () => {};
  HTMLCanvasElement.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: TRACK_WIDTH, height: 44 }) as DOMRect;
  // reduced motion: the time goes straight to its target, with no slide to wait for
  window.matchMedia = () => ({ matches: true }) as MediaQueryList;
}

type Pointer = { x: number; y?: number; id?: number; type?: 'mouse' | 'touch'; button?: number };

/** jsdom has no PointerEvent: a mouse event carrying the pointer's id and type. */
export function pointer(el: Element, name: 'down' | 'move' | 'up', { x, y = 17, id = 1, type = 'touch', button = 0 }: Pointer) {
  const event = new MouseEvent(`pointer${name}`, { bubbles: true, cancelable: true, clientX: x, clientY: y, button });
  Object.defineProperties(event, { pointerId: { value: id }, pointerType: { value: type } });
  act(() => void fireEvent(el, event));
}
