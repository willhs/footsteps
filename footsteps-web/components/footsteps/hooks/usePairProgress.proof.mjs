// The mistakes usePairProgress.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'idle-glide': {
    mistake: 'an animation frame every frame with nothing on screen to glide (bb4daa2)',
    edit: ['footsteps-web/components/footsteps/hooks/usePairProgress.ts', ': Infinity);', ': 1);'],
    expect: ['with nothing held, a jump in time asks for no animation frame'],
  },
};
