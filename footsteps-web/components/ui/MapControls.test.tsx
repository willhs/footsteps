import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import MapControls, { type ControlPanel } from './MapControls';

const onPanel = jest.fn();
const onGlobe = jest.fn();
const controls = (phone: boolean, panel: ControlPanel | null) =>
  render(
    <MapControls phone={phone} globe={false} onGlobe={onGlobe} dial={{ hour: 10, phase: 'day', onChange: jest.fn() }} panel={panel} onPanel={onPanel} draw="switches" how="sources" />,
  );

beforeEach(() => jest.clearAllMocks());

it('is a strip of four named buttons, one panel at a time', () => {
  controls(false, 'how');
  expect(screen.getByRole('button', { name: 'How we know this' })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('region', { name: 'How we know this' })).toHaveTextContent('sources');
  fireEvent.click(screen.getByRole('button', { name: 'What to draw' }));
  fireEvent.click(screen.getByRole('button', { name: 'How we know this' }));
  expect(onPanel.mock.calls).toEqual([['draw'], [null]]);
  fireEvent.click(screen.getByRole('button', { name: 'Globe view' }));
  expect(onGlobe).toHaveBeenCalledWith(true);
});

it('is one button on a phone, whose panel holds the rest', () => {
  controls(true, 'draw');
  expect(screen.getByRole('button', { name: 'Map options' })).toBeInTheDocument();
  expect(screen.getByRole('slider', { name: /Time of day/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Globe view' }));
  expect(onGlobe).toHaveBeenCalledWith(true);
  fireEvent.click(screen.getByRole('button', { name: 'How we know this' }));
  expect(onPanel).toHaveBeenCalledWith('how');
});
