import { cameraActions } from './touchCamera';

describe('camera buttons on a touch screen', () => {
  it('a level, north-up view offers a tilt only where there is 3D ground', () => {
    expect(cameraActions({ pitch: 0, bearing: 0 }, false)).toEqual({ north: false, tilt: null });
    expect(cameraActions({}, true)).toEqual({ north: false, tilt: 'tilt' });
  });

  it('a turned map offers north, either way round', () => {
    expect(cameraActions({ bearing: 40 }, false).north).toBe(true);
    expect(cameraActions({ bearing: -40 }, false).north).toBe(true);
    expect(cameraActions({ bearing: 359.8 }, false).north).toBe(false);
    expect(cameraActions({ bearing: -180 }, false).north).toBe(true);
  });

  it('a tilted map can always be laid flat, even away from the close-up', () => {
    expect(cameraActions({ pitch: 55 }, false).tilt).toBe('flatten');
    expect(cameraActions({ pitch: 30 }, true).tilt).toBe('flatten');
  });
});
