// The mistakes closeUpDepth.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'typed-depth': {
    mistake: 'the 3D ground pulled forward over the fields lying on it (d5a34ef)',
    edit: ['footsteps-web/components/footsteps/layers/Close3DLayer.ts', '...THE_GROUND,', 'parameters: THE_GROUND.parameters,'],
    expect: ['inFront'],
  },
};
