// The mistakes loaders.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'own-cache': {
    mistake: 'a failed ground index kept until reload (fixed in 0e09c2d)',
    whole: { rev: '0e09c2d~1', folder: 'footsteps-web' },
    expect: ['useGroundIndex.ts: pending'],
  },
};
