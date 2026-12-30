// The mistakes proofScripts.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'on-with-on': {
    mistake: 'scripts that compared a default-on flag "on" with "on" (039a8b9)',
    whole: { rev: '039a8b9~1', folder: 'footsteps-web' },
    expect: ['verify-food.mjs: &food=1', 'verify-shelters.mjs'],
  },
};
