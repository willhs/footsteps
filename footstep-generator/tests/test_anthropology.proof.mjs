// The mistakes test_anthropology.py must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'cards-vs-map': {
    mistake: 'person cards calling crowded places foragers where the map farms them (e5ef28e)',
    edit: ['deploy/budgie/api/atlas_measured.py','return "farming" if settled >= SETTLED_MAJORITY else "foraging"', 'return "foraging"'],
    only: 'uniform_cell',
    expect: ['RECORDED_DIFFERENCES'],
  },
};
