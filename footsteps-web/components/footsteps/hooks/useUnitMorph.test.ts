import { PEOPLE_YEARS } from '../../../lib/constants';
import { neighbourPair } from './useUnitMorph';

describe('neighbourPair: the pair ahead of the scrub', () => {
  test('later and earlier, and nothing past either end', () => {
    const i = PEOPLE_YEARS.indexOf(1000);
    expect(neighbourPair(PEOPLE_YEARS[i], PEOPLE_YEARS[i + 1], 1)).toEqual([PEOPLE_YEARS[i + 1], PEOPLE_YEARS[i + 2]]);
    expect(neighbourPair(PEOPLE_YEARS[i], PEOPLE_YEARS[i + 1], -1)).toEqual([PEOPLE_YEARS[i - 1], PEOPLE_YEARS[i]]);
    const n = PEOPLE_YEARS.length;
    expect(neighbourPair(PEOPLE_YEARS[n - 2], PEOPLE_YEARS[n - 1], 1)).toBeNull();
    expect(neighbourPair(PEOPLE_YEARS[0], PEOPLE_YEARS[1], -1)).toBeNull();
  });
});
