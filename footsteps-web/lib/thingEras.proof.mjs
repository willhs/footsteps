// The mistakes thingEras.test.ts must catch (footsteps-web/scripts/prove-guards.mjs): one date taken away each.
export const proofs = {
  'wool-undated': {
    mistake: 'the date for wool and felt dropped, so clothes and tents have them anywhere, whenever',
    edit: ['footsteps-web/lib/roleFacts.ts', "{ wool: 'wool', felt: 'wool', ", '{ '],
    expect: ['needs wool'],
  },
  'linen-undated': {
    mistake: 'the date for linen dropped, so people in the Americas and the Pacific wear flax before it was carried there',
    edit: ['footsteps-web/lib/roleFacts.ts', "linen: 'old-world', ", ''],
    expect: ['needs old-world'],
  },
  'child-sandals-undated': {
    mistake: "the sandals' date skipped for children, who wore them 30,000 years before anyone else",
    edit: ['footsteps-web/lib/footwear.ts', 'year >= SANDALS_FROM && roll >= 0.85', 'roll >= 0.85'],
    expect: ['is from -8550'],
  },
  'goat-hair-undated': {
    mistake: 'the date for goat-hair cloth dropped, so black tents stand before there were goats',
    edit: ['footsteps-web/lib/roleFacts.ts', ", hair: 'goat-hair' };", ' };'],
    expect: ['needs goat-hair'],
  },
};
