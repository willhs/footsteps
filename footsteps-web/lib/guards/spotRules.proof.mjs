// The mistakes spotRules.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'special-case-in-ranker': {
    mistake: 'a special case as one more branch in the ranker, outside the list of spot rules',
    edit: ['footsteps-web/components/footsteps/layers/siteRanking.ts', 'bytes[at + SEA] = sea;', 'if (sea === INLAND) return e;\n    bytes[at + SEA] = sea;'],
    expect: ['● siteRanking.ts has no new special case outside SPOT_RULES'],
  },
};
