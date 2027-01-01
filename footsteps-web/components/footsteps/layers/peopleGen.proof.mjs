// The mistakes peopleGen.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'pan-rebuild': {
    mistake: 'everyone in view made again on a small pan (fixed in feaa1da)',
    edit: ['footsteps-web/components/footsteps/layers/peopleGen.ts', 'let entry = last?.get(key);', 'let entry: CachedGroup | undefined;'],
    expect: ['keeps the people of the groups still in view'],
  },
};
