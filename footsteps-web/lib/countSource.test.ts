import { COUNT_SOURCE, countSourceAt } from './countSource';

describe('where a year’s head counts come from', () => {
  it('names the model, HYDE, the rough blend and GHS-POP by year', () => {
    expect(countSourceAt(-20000)).toBe('model');
    expect(countSourceAt(-10000)).toBe('hyde');
    expect(countSourceAt(1900)).toBe('hyde');
    expect(countSourceAt(1950)).toBe('blend');
    expect(countSourceAt(1970)).toBe('blend');
    expect(countSourceAt(1980)).toBe('ghs');
    expect(countSourceAt(2025)).toBe('ghs');
  });

  it('never calls a GHS-POP count a HYDE estimate', () => {
    expect(COUNT_SOURCE.ghs.headCount).not.toMatch(/HYDE/);
    expect(COUNT_SOURCE.ghs.counts).not.toMatch(/HYDE/);
  });
});
