import { hash2, hash32, rng } from './rng';

// Where people, households, hearths and trees stand is drawn from these, so their numbers must not move.
test('a seed gives the same sequence', () => {
  const r = rng(12345);
  expect([r(), r(), r()]).toEqual([0.9797282677609473, 0.3067522644996643, 0.484205421525985]);
});

test('the pair hash is stable, and hash2 is hash32 as a share', () => {
  expect(hash32(3, 7)).toBe(260807386);
  expect(hash2(3, 7)).toBe(hash32(3, 7) / 4294967296);
});
