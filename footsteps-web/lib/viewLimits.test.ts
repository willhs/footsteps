import { limitView, longitudeLimit, movementBetween } from './viewLimits';

const VIEW = { longitude: 10, latitude: 20, zoom: 5, pitch: 0, bearing: 0 };

describe('limitView', () => {
  it('leaves a view inside the limits as it is', () => {
    const tilted = { ...VIEW, pitch: 40, bearing: -15 };
    expect(limitView(tilted)).toEqual(tilted);
  });

  it.each([
    ['zoom', 0.49, 0.5],
    ['zoom', 0.5, 0.5],
    ['zoom', 0.51, 0.51],
    ['zoom', 19.99, 19.99],
    ['zoom', 20, 20],
    ['zoom', 20.01, 20],
    ['latitude', -85.01, -85],
    ['latitude', -84.99, -84.99],
    ['latitude', 84.99, 84.99],
    ['latitude', 85.01, 85],
    ['longitude', -180.01, -180],
    ['longitude', -179.99, -179.99],
    ['longitude', 179.99, 179.99],
    ['longitude', 180.01, 180],
  ])('%s %d becomes %d', (key, asked, allowed) => {
    expect(limitView({ ...VIEW, [key]: asked })).toEqual({ ...VIEW, [key]: allowed });
  });

  it.each([
    [2, 180],
    [1.99, 179.1],
    [1, 90],
    [0.5, 45],
  ])('at zoom %d the map stops %d degrees east and west', (zoom, limit) => {
    expect(longitudeLimit(zoom)).toBeCloseTo(limit, 10);
    const at = (longitude: number) => limitView({ ...VIEW, zoom, longitude }).longitude;
    expect(at(limit - 0.01)).toBe(limit - 0.01);
    expect(at(limit + 0.01)).toBeCloseTo(limit, 10);
    expect(at(-limit + 0.01)).toBe(-limit + 0.01);
    expect(at(-limit - 0.01)).toBeCloseTo(-limit, 10);
  });

  it('takes the longitude limit from the zoom the map allows, not the one asked for', () => {
    expect(limitView({ ...VIEW, zoom: 0, longitude: 100 })).toMatchObject({ zoom: 0.5, longitude: 45 });
  });

  it('with no pitch or bearing looks straight down, north up', () => {
    expect(limitView({ longitude: 10, latitude: 20, zoom: 5 })).toEqual(VIEW);
  });
});

describe('movementBetween', () => {
  const change = (after: Partial<typeof VIEW>, zooming = false) =>
    movementBetween({ ...VIEW, longitude: 0, latitude: 0, zoom: 1 }, { ...VIEW, longitude: 0, latitude: 0, zoom: 1, ...after }, zooming);

  it.each([
    ['nothing', {}, false, false],
    ['zoom in by 0.009', { zoom: 1.009 }, false, false],
    ['zoom in by 0.011', { zoom: 1.011 }, true, false],
    ['zoom out by 0.009', { zoom: 0.991 }, false, false],
    ['zoom out by 0.011', { zoom: 0.989 }, true, false],
    ['east by exactly 0.1', { longitude: 0.1 }, false, false],
    ['east by 0.11', { longitude: 0.11 }, false, true],
    ['west by 0.11', { longitude: -0.11 }, false, true],
    ['north by exactly 0.1', { latitude: 0.1 }, false, false],
    ['north by 0.11', { latitude: 0.11 }, false, true],
    ['south by 0.11', { latitude: -0.11 }, false, true],
    ['zoom and east at once', { zoom: 2, longitude: 1 }, true, true],
    ['a tilt and a turn', { pitch: 30, bearing: 30 }, false, false],
  ])('%s', (_, after, zoomed, panned) => {
    expect(change(after)).toEqual({ zoomed, panned });
  });

  it('while zooming, sideways movement is not a pan', () => {
    expect(change({ zoom: 2, longitude: 1, latitude: 1 }, true)).toEqual({ zoomed: true, panned: false });
  });
});
