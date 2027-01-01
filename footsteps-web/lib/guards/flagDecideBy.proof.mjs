// The mistakes flagDecideBy.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'flag-with-no-date': {
    mistake: 'a new flag with no day it will be decided, so it stays opt-in for good (task 0034)',
    edit: ['footsteps-web/lib/flagRegistry.js', "// In \"What to draw\", under Close-up.", "// In \"What to draw\", under Close-up.\n  { name: 'undated', kind: 'opt-in' },"],
    expect: ['?undated is a new flag'],
  },
};
