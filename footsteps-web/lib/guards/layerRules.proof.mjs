// The mistakes layerRules.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'layer-rules-off': {
    mistake: 'the lint rules for depth, plain images and the glide switched off',
    from: { rev: '660392f', files: ['footsteps-web/.eslintrc.json'] },
    expect: ['depth outside stacking.ts is refused', 'a plain BitmapLayer is refused', 'a second glide between data years is refused'],
  },
};
