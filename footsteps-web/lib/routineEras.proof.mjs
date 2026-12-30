// The mistakes routineEras.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'role-row-dropped': {
    mistake: 'a role dropped from the list of what people do, so anyone can have it anywhere: milkers among llama herders',
    edit: [
      'footsteps-web/lib/roleFacts.ts',
      "  milker: { needs: ['milk'], unsourced: 'when milking began, where an animal to milk was already kept' },\n",
      '',
    ],
    expect: ['herder milker the role needs milk', 'andes'],
  },
  'tack-unguarded': {
    mistake: 'tack mended in a camp with no animal to ride or harness',
    edit: ['footsteps-web/lib/routine.ts', 'return (p.noMount && WITHOUT_MOUNT[word]) || word;', 'return word;'],
    expect: ['mending tack', 'needs mount'],
  },
};
