// The mistakes dryGround.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'people-in-lakes': {
    mistake: 'people standing in a past lake (review bug B)',
    edit: ['footsteps-web/components/footsteps/layers/peopleGen.ts', 'const standing = stands(wet, p.position, p.dwelling);', 'const standing = true;'],
    expect: ['people: none in the lake'],
  },
  'huts-in-lakes': {
    mistake: 'huts drawn without asking where the water is (41a4d97)',
    edit: ['footsteps-web/components/footsteps/layers/close3d/shelterFeature.ts', 'if (h === null || !stands(wet, shelter.position)) continue;', 'if (h === null) continue;'],
    expect: ['dwellings: none in the lake'],
  },
};
