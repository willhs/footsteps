import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import DataLegend, { TerrainPanel, useLegendNotes } from './DataLegend';
import { provenance } from '@/lib/provenance';

// The real module draws with deck.gl layers, which Jest cannot load; the legend only needs the dot colour.
jest.mock('../hooks/useOtherHumansLayer', () => ({ OTHER_HUMANS_RGB: [200, 170, 255] }));

const BASE = { modelled: false, counted: provenance(1900), glow: false, pickable: true, dwellings: false, otherHumans: false, terrainTiles: false };

afterEach(() => window.localStorage.clear());

function Legend(props: Partial<typeof BASE>) {
  const notes = useLegendNotes();
  return <DataLegend notes={notes} {...BASE} {...props} />;
}

it('opens the notes on the toggle and remembers the choice', () => {
  render(<Legend />);
  expect(screen.queryByTestId('count-note')).toBeNull();
  fireEvent.click(screen.getByTestId('notes-toggle'));
  expect(screen.getByTestId('count-note')).toBeInTheDocument();
  expect(window.localStorage.getItem('footsteps.legendNotes')).toBe('1');
  expect(screen.getByText(/Mapzen \/ AWS Terrain Tiles/)).toBeInTheDocument();
});

it('starts open when the notes were left open', () => {
  window.localStorage.setItem('footsteps.legendNotes', '1');
  const { result } = renderHook(() => useLegendNotes());
  expect(result.current[0]).toBe(true);
  act(() => result.current[1](false));
  expect(window.localStorage.getItem('footsteps.legendNotes')).toBe('0');
});

it('labels the adjusted spread and the model', () => {
  render(<Legend counted={provenance(-8000, { adjusted: true })} />);
  expect(screen.getByTestId('spread-label')).toBeInTheDocument();
  render(<Legend modelled />);
  expect(screen.getByText('Modelled, not measured.')).toBeInTheDocument();
});

it('names the colour pyramid only when it is drawn', () => {
  const { rerender } = render(<TerrainPanel terrainTiles={false} />);
  expect(screen.queryByText(/today's ground/)).toBeNull();
  rerender(<TerrainPanel terrainTiles />);
  expect(screen.getByText(/today's ground/)).toBeInTheDocument();
});
