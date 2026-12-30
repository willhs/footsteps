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
  'crops-undated': {
    mistake: 'fields coloured with crops that had not reached the place',
    edit: ['footsteps-web/lib/waysOfLife.ts', 'return since <= era ?', 'return since <= era + 9 ?'],
    expect: ['is not there yet'],
  },
  'pasture-ungated': {
    mistake: 'pasture strips on a farm before any herd animal had arrived',
    edit: ['footsteps-web/components/footsteps/layers/fieldCrops.ts', 'roll >= FALLOW_SHARE && pastured', 'roll >= FALLOW_SHARE'],
    expect: ['before a herd animal'],
  },
  'blade-undated': {
    mistake: "bronze in a farmer's hand before there was metal",
    edit: ['footsteps-web/components/footsteps/overlays/Portrait.tsx', ' || year <= METAL_AFTER', ''],
    expect: ["bronze blade"],
  },
  'ornament-metal-undated': {
    mistake: 'torcs and pins in metal before there was metal',
    edit: ['footsteps-web/lib/avatarSpec.ts', 'year > METAL_AFTER && ', ''],
    expect: ['a metal torc or pin'],
  },
  'goat-hair-undated': {
    mistake: 'the date for goat-hair cloth dropped, so black tents stand before there were goats',
    edit: ['footsteps-web/lib/roleFacts.ts', ", hair: 'goat-hair' };", ' };'],
    expect: ['needs goat-hair'],
  },
};
