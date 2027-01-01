import { glideAt } from './TimeBar';
import { posAt } from '@/lib/timeScale';

describe('glideAt: a click slides the time along the bar', () => {
  test('starts where it was, ends on the target', () => {
    expect(glideAt(1000, 1500, 0)).toBeCloseTo(1000, 6);
    expect(glideAt(1000, 1500, 1)).toBe(1500);
    expect(glideAt(1000, 1500, 2)).toBe(1500);
  });
  test('moves evenly along the bar, fastest at first (eased out)', () => {
    const from = -20000;
    const to = 1000;
    const at = (s: number) => (posAt(glideAt(from, to, s)) - posAt(from)) / (posAt(to) - posAt(from));
    expect(at(0.5)).toBeCloseTo(0.875, 3);
    expect(at(0.25)).toBeGreaterThan(0.25);
    for (let s = 0.1; s < 1; s += 0.1) expect(at(s)).toBeGreaterThan(at(s - 0.1));
  });
});
