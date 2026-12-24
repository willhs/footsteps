/** @jest-environment jsdom */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import SupportingText from './SupportingText';
import { closeUpRules, NO_CLOSE_UP_FLAGS } from '@/lib/closeUp';
import { resetFlags } from '@/lib/flags';

const NOW = new Date('2026-06-21T12:00:00Z');
const BASE = {
  dotCount: 420,
  totalPopulation: 1_234_567,
  viewState: { zoom: 4.5, longitude: 0, latitude: 20 },
  year: 1000,
  now: NOW,
};

beforeEach(() => {
  jest.useFakeTimers();
  resetFlags();
  window.history.replaceState(null, '', '/');
});

afterEach(() => {
  cleanup();
  jest.useRealTimers();
  resetFlags();
  window.history.replaceState(null, '', '/');
});

it('renders year, formatted population, zoom, and toggles the details section', () => {
  render(<SupportingText {...BASE} />);
  expect(screen.getByText('1000 CE')).toBeInTheDocument();
  expect(screen.getByText('1.2M people')).toBeInTheDocument();
  const toggle = screen.getByTestId('stats-more-toggle');
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByText('Zoom 4.5x')).toBeInTheDocument();
  expect(screen.getByText('Groups, whole map')).toBeInTheDocument();
  expect(screen.getByText('420')).toBeInTheDocument();

  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(toggle).toHaveTextContent('Less ▴');
});

it('debounces positive updates at 120 ms and delays zero by 500 ms for population and dot count', () => {
  const { rerender } = render(<SupportingText {...BASE} />);
  rerender(<SupportingText {...BASE} totalPopulation={5_000_000} dotCount={999} />);
  expect(screen.getByText('1.2M people')).toBeInTheDocument();
  expect(screen.getByText('420')).toBeInTheDocument();

  act(() => {
    jest.advanceTimersByTime(120);
  });
  expect(screen.getByText('5M people')).toBeInTheDocument();
  expect(screen.getByText('999')).toBeInTheDocument();

  rerender(<SupportingText {...BASE} totalPopulation={0} dotCount={0} />);
  act(() => {
    jest.advanceTimersByTime(400);
  });
  expect(screen.getByText('5M people')).toBeInTheDocument();
  expect(screen.getByText('999')).toBeInTheDocument();

  act(() => {
    jest.advanceTimersByTime(100);
  });
  expect(screen.getByText('0 people')).toBeInTheDocument();
  expect(screen.getByText('0')).toBeInTheDocument();
});

it('shows the modelled population range before HYDE, and sun time at group zoom', () => {
  render(<SupportingText {...BASE} year={-20000} viewState={{ zoom: 8.2, longitude: 15, latitude: 45 }} />);
  expect(screen.getByText('modelled, not measured')).toBeInTheDocument();
  expect(screen.getByTestId('sun-time')).toHaveTextContent('local sun time');
});

it('renders optional spread, past-water, ice, names, and close-up flag notes', () => {
  render(
    <SupportingText
      {...BASE}
      closeUp={closeUpRules(
        { ...NO_CLOSE_UP_FLAGS, close3d: true, sky: true, ground: true, fields: true },
        { zoom: 16, globe: false, settlements: true, mode: 'auto', year: 1000 },
      )}
      names
      spread={{ label: 'Spread label', title: 'Spread title' }}
      pastWater={{ label: 'Lake label', title: 'Lake title' }}
      ice={{ label: 'Ice label', title: 'Ice title' }}
    />,
  );
  expect(screen.getByTestId('spread-note')).toHaveTextContent('Spread label');
  expect(screen.getByTestId('pastwater-note')).toHaveTextContent('Lake label');
  expect(screen.getByTestId('ice-note')).toHaveTextContent('Ice label');
  expect(screen.getByTestId('names-note')).toHaveTextContent('Names imagined');
  expect(screen.getByTestId('close3d-note')).toHaveTextContent(
    '3D: ground measured, light and surface and fields and paths imagined',
  );
});

it('flashes year for 180 ms and metric counts for 120 ms on change', () => {
  const { rerender } = render(<SupportingText {...BASE} />);
  const yearEl = screen.getByText('1000 CE');
  expect(yearEl).toHaveClass('metric-flash');
  act(() => {
    jest.advanceTimersByTime(120);
  });
  expect(yearEl).toHaveClass('metric-flash');
  act(() => {
    jest.advanceTimersByTime(60);
  });
  expect(yearEl).not.toHaveClass('metric-flash');

  rerender(<SupportingText {...BASE} year={1100} />);
  expect(screen.getByText('1100 CE')).toHaveClass('metric-flash');
  act(() => {
    jest.advanceTimersByTime(180);
  });
  expect(screen.getByText('1100 CE')).not.toHaveClass('metric-flash');
});
