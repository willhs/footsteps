import { DECK_OPACITY_GAMMA, linearOpacity } from './linearOpacity';

test("deck.gl's curve undone: the drawn alpha is the share asked for", () => {
  for (const share of [0, 0.04, 0.25, 0.5, 0.9, 1]) expect(linearOpacity(share) ** (1 / DECK_OPACITY_GAMMA)).toBeCloseTo(share, 6);
  expect(linearOpacity(-1)).toBe(0);
  expect(linearOpacity(2)).toBe(1);
});
