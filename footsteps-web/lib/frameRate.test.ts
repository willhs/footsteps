import { frameReading, pixelRatioFrom } from './frameRate';

describe('?dpr=', () => {
  it('takes a positive number', () => {
    expect(pixelRatioFrom('2')).toBe(2);
    expect(pixelRatioFrom('1.5')).toBe(1.5);
  });

  it('holds a ratio that would blank the map to a drawable one', () => {
    expect(pixelRatioFrom('0.0001')).toBe(0.5);
    expect(pixelRatioFrom('1000')).toBe(4);
  });

  it("keeps the screen's own ratio when absent or not a positive number", () => {
    for (const value of [null, '', '0', '-1', 'two', 'Infinity']) expect(pixelRatioFrom(value)).toBe(true);
  });
});

describe('the frame-rate readout', () => {
  it('says frames a second and the pixel ratio actually drawn', () => {
    expect(frameReading(45, 1500, { width: 780, height: 1688, clientWidth: 390 })).toBe('30 fps · 780 × 1688 (2×)');
  });
});
