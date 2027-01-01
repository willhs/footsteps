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
  'goat-on-any-herd': {
    mistake: 'a goat pictured beside a herder wherever any herd animal had arrived, goat or not',
    edit: ['footsteps-web/components/footsteps/layers/peopleGen.ts', "had.has('goat')", "had.has('herds')"],
    expect: ['card icon herder', 'needs goat'],
  },
  'tack-unguarded': {
    mistake: 'tack mended in a camp with no animal to ride or harness',
    edit: ['footsteps-web/lib/routine.ts', 'return (p.noMount && WITHOUT_MOUNT[word]) || word;', 'return word;'],
    expect: ['mending tack', 'needs mount'],
  },
};
