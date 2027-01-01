// The mistakes cardColumn.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'cards-in-the-page': {
    mistake: 'the page drawing each card itself, so every new card meant editing the others (before 07540d3)',
    from: { rev: '07540d3~1', files: ['footsteps-web/components/footsteps/FootstepsViz.tsx'] },
    expect: ['components/footsteps/FootstepsViz.tsx draws PlaceCard', 'components/footsteps/FootstepsViz.tsx draws FeaturedPerson'],
  },
};
