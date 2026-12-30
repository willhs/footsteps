// The mistakes flagLists.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'flags-listed-again': {
    mistake: 'every flag typed again in the page, close-up and menu lists (task 0050)',
    from: { rev: 'fcb29234', files: ['footsteps-web/lib/pageFlags.ts', 'footsteps-web/lib/closeUp.ts', 'footsteps-web/lib/flagChoices.ts'] },
    expect: ['lib/pageFlags.ts: ', 'lib/closeUp.ts: ', 'lib/flagChoices.ts: '],
  },
};
