// `jest.mock('@/…')` names the same module an import of that path does (jest.config.js `moduleNameMapper`).
import { levelToPeople } from '@/lib/peopleLevels';
import { levelToPeople as byItsPath } from './peopleLevels';

jest.mock('@/lib/peopleLevels', () => ({ levelToPeople: (level: number) => level + 1 }));

it('mocks the module behind both spellings of its path', () => {
  expect(levelToPeople(1)).toBe(2);
  expect(byItsPath(1)).toBe(2);
  expect(jest.requireActual<typeof import('./peopleLevels')>('@/lib/peopleLevels').levelToPeople(0)).toBe(0);
});
