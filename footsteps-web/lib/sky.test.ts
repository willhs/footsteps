import { SKY_FAR_DISTANCES, cameraDistanceM, cameraLift, closeUpLook, farMultiplier, horizonRow, overlayTint, sceneLight, skyBackdrop, sunVector } from './sky';
import { CLOSE_UP_FROM_ZOOM } from './closeUp';
import { sunPosition } from './sunTime';
import { TOUCH_TILT_PITCH } from './touchCamera';

/** A hand tilt steep enough that the horizon, and the sky above it, are in frame. */
const SKY_PITCH = 74;

// 21 June 2024 (the still day): the Nile at Luxor, local sun time = UTC + 2:10.
const LON = 32.6;
const LAT = 25.7;
const at = (utcHours: number) => Date.UTC(2024, 5, 21) + utcHours * 3_600_000;
const warmth = (c: number[]) => c[0] - c[2];

test('the sun vector is a unit vector: east in the morning, west in the afternoon, high at noon', () => {
  for (const h of [3, 7, 9.8, 13, 16.5, 22]) {
    const v = sunVector(LON, LAT, sunPosition(new Date(at(h))));
    expect(Math.hypot(...v)).toBeCloseTo(1, 6);
  }
  expect(sunVector(LON, LAT, sunPosition(new Date(at(5))))[0]).toBeGreaterThan(0.5);
  expect(sunVector(LON, LAT, sunPosition(new Date(at(14))))[0]).toBeLessThan(-0.5);
  // Local noon at 25.7°N on the solstice: 87.7° up, a little south (declination 23.4° < latitude).
  const noon = sunVector(LON, LAT, sunPosition(new Date(at(12 - LON / 15))));
  expect(noon[2]).toBeGreaterThan(0.99);
  expect(noon[1]).toBeLessThan(0);
});

test('midday is white light under a blue sky; dusk is low and warm; night is a dim blue-grey moon with a floor', () => {
  const noon = sceneLight(LON, LAT, at(9.8));
  const dusk = sceneLight(LON, LAT, at(16.45));
  const night = sceneLight(LON, LAT, at(20.5));
  expect(noon.sun[2]).toBeGreaterThan(0.95);
  expect(noon.zenith[2]).toBeGreaterThan(noon.zenith[0]);
  expect(Math.min(...noon.direct)).toBeGreaterThan(0.85);
  expect(dusk.sun[2]).toBeLessThan(0.1);
  expect(dusk.sun[0]).toBeLessThan(-0.8); // in the west
  expect(warmth(dusk.direct)).toBeGreaterThan(0.4);
  expect(warmth(dusk.horizon)).toBeGreaterThan(warmth(noon.horizon) + 0.3);
  expect(Math.max(...night.direct)).toBeLessThan(0.35);
  expect(night.direct[2]).toBeGreaterThan(night.direct[0]);
  expect(Math.min(...night.ambient)).toBeGreaterThan(0.05);
  expect(night.sun[2]).toBeGreaterThan(0.5); // the moon stands up in the sky, so slopes still read
  expect(night.key).not.toBe(noon.key);
  expect(sceneLight(LON, LAT, at(9.8)).key).toBe(noon.key);
});

test('the light turns smoothly through dusk: no visible jump between minutes', () => {
  // What a slope sees is the direct light along its direction; the sun hands over to the moon while both are weak.
  const seen = (l: ReturnType<typeof sceneLight>) => l.sun.flatMap((s) => l.direct.map((d) => s * d));
  let last = sceneLight(LON, LAT, at(16));
  for (let m = 1; m <= 180; m++) {
    const l = sceneLight(LON, LAT, at(16 + m / 60));
    const [a, b] = [seen(l), seen(last)];
    const jump = Math.max(...a.map((v, i) => Math.abs(v - b[i])), ...l.ambient.map((v, i) => Math.abs(v - last.ambient[i])));
    expect(jump).toBeLessThan(0.05);
    last = l;
  }
});

test('the horizon is off the top of the frame at the plain tilt and in it at the sky tilt', () => {
  expect(horizonRow(TOUCH_TILT_PITCH)).toBeLessThan(0);
  expect(horizonRow(SKY_PITCH)).toBeGreaterThan(0.03);
  expect(horizonRow(SKY_PITCH)).toBeLessThan(0.2);
  expect(skyBackdrop(sceneLight(LON, LAT, at(9.8)), SKY_PITCH)).toMatch(/^linear-gradient\(to bottom, rgba/);
});

test('the camera is lifted above the ground it looks at, never into a mountain, and not at all over lowland', () => {
  const dist = cameraDistanceM(13, 46.55, 800);
  expect(dist).toBeGreaterThan(7500);
  expect(dist).toBeLessThan(8500);
  const above = dist * Math.cos((SKY_PITCH * Math.PI) / 180);
  expect(cameraLift(0, 0, dist, SKY_PITCH, 1.6)).toBe(0);
  expect(cameraLift(-30, -50, dist, SKY_PITCH, 1.6)).toBe(0);
  // Jungfrau: 3,300 m at the centre, 2,800 m under the camera. The camera ends up above both drawn heights.
  const lift = cameraLift(3300, 2800, dist, SKY_PITCH, 1.6);
  expect(lift).toBeGreaterThanOrEqual(3300 * 1.6);
  expect(lift + above).toBeGreaterThan(2800 * 1.6);
  // A ridge under the camera higher than the centre still leaves the camera above it.
  expect(cameraLift(500, 3000, dist, SKY_PITCH, 1.6) + above).toBeGreaterThan(3000 * 1.6 + 80);
});

test('at the closest zoom the camera is not lifted far above the ground it looks at (it shrank the view to half)', () => {
  const ZOOM_MAX = 20;
  const dist = cameraDistanceM(ZOOM_MAX, -24, 900);
  const ground = 1000;
  // Top-down, the same ground under the camera and at the centre: the camera stays at its own height above it, not 80 m more.
  expect(cameraLift(0, ground, dist, 0, 1.6)).toBeLessThanOrEqual(ground * 1.6);
  // It still keeps clear of ground under it.
  expect(cameraLift(0, ground, dist, 0, 1.6) + dist).toBeGreaterThan(ground * 1.6 + 0.4 * dist);
});

test('things on the ground keep their daylight colour by day and dim and cool at night, like the ground under them', () => {
  const noon = sceneLight(LON, LAT, at(12));
  const night = sceneLight(LON, LAT, at(0));
  for (const v of overlayTint(noon)) expect(v).toBeGreaterThan(0.6);
  const n = overlayTint(night);
  for (const v of n) expect(v).toBeLessThan(0.35);
  expect(n[2]).toBeGreaterThan(n[0]); // moonlight is blue
  for (const v of overlayTint({ sun: [0, 0, 1], direct: [5, 5, 5], ambient: [1, 1, 1] })) expect(v).toBe(1);
});

describe('farMultiplier', () => {
  it('leaves a view that does not reach the horizon at deck.gl default', () => {
    expect(farMultiplier(0)).toBeCloseTo(1.01);
    expect(farMultiplier(55)).toBeCloseTo(1.01);
  });

  it('pulls the far plane in to SKY_FAR_DISTANCES camera distances at the sky tilt', () => {
    // math.gl: furthest = sin(pitch) · sin(fov/2) / sin(max(0.01, 90° − pitch − fov/2)) + 1 camera distances.
    const furthest = (Math.sin((74 * Math.PI) / 180) * Math.sin((18.435 * Math.PI) / 180)) / Math.sin(0.01) + 1;
    expect(farMultiplier(74) * furthest).toBeCloseTo(SKY_FAR_DISTANCES, 2);
    expect(farMultiplier(74)).toBeLessThan(farMultiplier(70));
  });
});

test('the close-up starts with the flat map\'s sea and air, and turns into its own with no jump', () => {
  expect(closeUpLook(CLOSE_UP_FROM_ZOOM)).toBe(0);
  expect(closeUpLook(12)).toBe(1);
  // A quarter of a zoom level, about one notch of a slow scroll, is never more than a tenth of the change.
  for (let zoom = 7; zoom < 12; zoom += 0.25) expect(closeUpLook(zoom + 0.25) - closeUpLook(zoom)).toBeLessThan(0.1);
});
