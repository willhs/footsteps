import { SKY_MAX_PITCH, farMultiplier } from './close3d';
import { drawnView, farPlane, keptLift, nextLiftAnchor } from './mapCamera';

const VIEW = { longitude: 10, latitude: 46, zoom: 12, pitch: 60, bearing: 0 };

describe('farPlane', () => {
  it('is unset unless the close-up is lit', () => {
    expect(farPlane(false, 60)).toBeUndefined();
  });
  it('is unset looking straight down, where the far plane is deck.gl’s own', () => {
    expect(farPlane(true, 0)).toBeUndefined();
  });
  it('is the haze distance rounded to two decimals when tilted to the horizon', () => {
    const far = farPlane(true, 74);
    expect(far).toBe(Math.round(farMultiplier(74) * 100) / 100);
    expect(far).toBeLessThan(1.01);
  });
});

describe('keptLift', () => {
  const ground = { full: 900, min: 300 };
  it('is 0 unless lit', () => {
    expect(keptLift(false, ground, null, VIEW)).toBe(0);
  });
  it('starts a view set from the URL at the full lift', () => {
    expect(keptLift(true, ground, null, VIEW)).toBe(900);
  });
  it('keeps the lift a view was moved with, never below the clearance', () => {
    const anchor = { longitude: 10, latitude: 46, zoom: 12, lift: 500 };
    expect(keptLift(true, ground, anchor, VIEW)).toBe(500);
    expect(keptLift(true, ground, { ...anchor, lift: 100 }, VIEW)).toBe(300);
  });
  it('drops an anchor for another view', () => {
    expect(keptLift(true, ground, { longitude: 11, latitude: 46, zoom: 12, lift: 500 }, VIEW)).toBe(900);
  });
});

describe('drawnView', () => {
  it('is the view itself off the close-up map (the globe, or close3d off)', () => {
    expect(drawnView(VIEW, { onMap: false, lit: true, lift: 500 })).toBe(VIEW);
  });
  it('sets the pitch on the flat map, unlit', () => {
    expect(drawnView({ longitude: 0, latitude: 0, zoom: 9 }, { onMap: true, lit: false, lift: 0 })).toEqual({ longitude: 0, latitude: 0, zoom: 9, pitch: 0 });
  });
  it('raises the pitch cap and lifts the eye when lit', () => {
    expect(drawnView(VIEW, { onMap: true, lit: true, lift: 500 })).toEqual({ ...VIEW, maxPitch: SKY_MAX_PITCH, position: [0, 0, 500] });
  });
});

describe('nextLiftAnchor', () => {
  const moved = { viewState: { ...VIEW, position: [0, 0, 640] }, interactionState: { isDragging: true } };
  it('anchors a move made on the map at the lift it was drawn with', () => {
    expect(nextLiftAnchor(moved, true, null, 500)).toEqual({ longitude: 10, latitude: 46, zoom: 12, lift: 640 });
  });
  it('falls back to the lift now when the change carries no eye', () => {
    expect(nextLiftAnchor({ viewState: VIEW, interactionState: { isZooming: true } }, true, null, 500)?.lift).toBe(500);
  });
  it('does not anchor a change at load or on resize', () => {
    expect(nextLiftAnchor({ viewState: VIEW }, true, null, 0)).toBeNull();
  });
  it('keeps anchoring the change deck sends as a drag ends', () => {
    const anchor = { longitude: 9, latitude: 46, zoom: 12, lift: 600 };
    expect(nextLiftAnchor({ viewState: VIEW }, true, anchor, 600)).toEqual({ longitude: 10, latitude: 46, zoom: 12, lift: 600 });
  });
  it('drops the anchor for a view that will not be lit', () => {
    expect(nextLiftAnchor(moved, false, null, 500)).toBeNull();
  });
});
