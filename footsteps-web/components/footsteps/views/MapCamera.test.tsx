// To a screen reader the map is one named picture, not an unnamed Tab stop; for a visitor who asks for less motion it does not
// slide on after a drag.
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { MapCanvas, type MapCameraState } from './MapCamera';

const mockController = jest.fn();
/** deck.gl as it draws itself: its canvas in a box it makes a Tab stop. */
jest.mock('@deck.gl/react', () => {
  const React = jest.requireActual('react');
  return {
    __esModule: true,
    default: React.forwardRef(function DeckGL({ onLoad, controller }: { onLoad: () => void; controller: object }, ref: unknown) {
      const canvas = React.useRef(null);
      mockController(controller);
      React.useImperativeHandle(ref, () => ({ deck: { getCanvas: () => canvas.current, redraw: () => {}, getViewports: () => [] } }));
      React.useEffect(() => onLoad(), [onLoad]);
      return (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- what deck.gl does, which the test sees undone
        <div data-testid="wrapper" tabIndex={0}>
          <canvas ref={canvas} />
        </div>
      );
    }),
  };
});
jest.mock('@deck.gl/core', () => ({ _GlobeView: class {}, MapView: class {} }));
jest.mock('../../../lib/groundController', () => ({ GroundMapController: class {} }));
jest.mock('../hooks/useGroundLift', () => () => 0);

const asks = { matches: false };
window.matchMedia = (() => asks) as unknown as typeof window.matchMedia;

const CAMERA = { viewState: { longitude: 0, latitude: 0, zoom: 1 }, onViewStateChange: () => {}, lift: 0 } as unknown as MapCameraState;
const map = () => render(<MapCanvas camera={CAMERA} globe={false} layers={[]} light={null} />);

test('the map is a picture with a short name, and not a Tab stop', () => {
  map();
  expect(screen.getByRole('img', { name: 'Map of where people lived' }).tagName).toBe('CANVAS');
  expect(screen.getByTestId('wrapper')).not.toHaveAttribute('tabindex');
});

test.each([
  [false, 300],
  [true, 0],
])('asked for less motion: %s, the slide on after a drag lasts %i ms', (less, inertia) => {
  asks.matches = less;
  map();
  expect(mockController).toHaveBeenLastCalledWith(expect.objectContaining({ inertia }));
});
