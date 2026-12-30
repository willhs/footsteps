// The mistakes routineRules.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'age-typed': {
    mistake: 'the ages of a child typed into the card again, as before lib/ageBands.ts',
    from: { rev: '7e07ba2', files: ['footsteps-web/components/footsteps/layers/personCard.ts'] },
    expect: ['personCard.ts: age: p.age < 13'],
  },
  'legs-walked-again': {
    mistake: 'the follow-a-day player working out the legs of a trip itself',
    from: { rev: '7e07ba2', files: ['footsteps-web/lib/followDay.ts'] },
    expect: ['lib/followDay.ts: pace: WALK_MS'],
  },
  'now-put-together': {
    mistake: 'the 3D figure putting together what a person is doing now',
    from: { rev: '7e07ba2', files: ['footsteps-web/components/footsteps/overlays/Avatar3D.tsx'] },
    expect: ['Avatar3D.tsx: now: stateAt(planOf('],
  },
};
