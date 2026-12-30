// The mistakes rawNumbers.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'raw-head-count': {
    mistake: 'a guessed head count printed by the component itself, past lib/estimate.ts',
    edit: ['footsteps-web/components/footsteps/overlays/OtherHumansTooltip.tsx', 'about {headCount(band.people)} people', 'about {band.people} people'],
    expect: ['OtherHumansTooltip.tsx', 'band.people (a head count)'],
  },
};
