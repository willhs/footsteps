import parseInitialViewState from './parseInitialViewState';
import { resetFlags } from './flags';
import { OPENING, PEOPLE_YEARS } from './constants';
import { ZOOM } from '@/components/footsteps/hooks/peopleView';

afterEach(() => {
  resetFlags();
  window.history.replaceState(null, '', '/');
});

it('preserves missing, empty, invalid and repeated camera values', () => {
  const { latitude, longitude, zoom } = OPENING;
  expect(parseInitialViewState('')).toEqual({ longitude, latitude, zoom, pitch: 0, bearing: 0 });
  expect(parseInitialViewState('?lat=&lon=bad&zoom=Infinity')).toMatchObject({ latitude: 0, longitude, zoom });
  expect(parseInitialViewState('?lat=12&lat=40&lon=-30&zoom=7')).toMatchObject({ latitude: 12, longitude: -30, zoom: 7 });
});

it('opens further out on a narrow screen, unless the link says otherwise', () => {
  const wide = window.innerWidth;
  window.innerWidth = OPENING.narrowBelowPx - 1;
  expect(parseInitialViewState('')).toMatchObject({ zoom: OPENING.narrowZoom });
  expect(parseInitialViewState('?zoom=7')).toMatchObject({ zoom: 7 });
  window.innerWidth = wide;
});

it('opens in the far-out firelight, which needs no settlement model, so the first people come at once', () => {
  expect(OPENING.zoom).toBeLessThan(ZOOM.unitsIn);
  expect(PEOPLE_YEARS).toContain(OPENING.year);
});

it('retains truthy canonical-value precedence over camera aliases', () => {
  expect(parseInitialViewState('?lng=7&z=8')).toMatchObject({ longitude: 7, zoom: 8 });
  expect(parseInitialViewState('?lon=&lng=7&zoom=&z=8')).toMatchObject({ longitude: 7, zoom: 8 });
  expect(parseInitialViewState('?lon=0&lng=7&zoom=0&z=8')).toMatchObject({ longitude: 0, zoom: 0 });
  expect(parseInitialViewState('?lon=bad&lng=7&zoom=bad&z=8')).toMatchObject({ longitude: OPENING.longitude, zoom: OPENING.zoom });
});

it('uses the shared page snapshot when no explicit search is supplied', () => {
  window.history.replaceState(null, '', '/?lat=12&lng=7&z=8');
  expect(parseInitialViewState()).toMatchObject({ latitude: 12, longitude: 7, zoom: 8 });
  window.history.replaceState(null, '', '/?lat=40');
  expect(parseInitialViewState()).toMatchObject({ latitude: 12, longitude: 7, zoom: 8 });
});
