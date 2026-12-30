// The mistakes fileSize.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'big-file': {
    mistake: 'the wardrobe as one file of 58 KB (split in December 2026)',
    from: { rev: '72168a9', files: ['footsteps-web/lib/wardrobe.ts'] },
    expect: ['lib/wardrobe.ts is'],
  },
};
