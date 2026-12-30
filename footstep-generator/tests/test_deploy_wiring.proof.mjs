// The mistakes test_deploy_wiring.py must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'mount-missing': {
    mistake: 'the food folder published but not mounted (6da19a4)',
    from: { rev: '6da19a4~1', files: ['deploy/budgie/docker-compose.yml'] },
    only: 'mounted',
    expect: ["'food': 0"],
  },
  'mount-twice': {
    mistake: 'the food folder mounted twice (68feb4b)',
    from: { rev: '68feb4b~1', files: ['deploy/budgie/docker-compose.yml'] },
    only: 'mounted',
    expect: ["'food': 2"],
  },
  'smoke-misses': {
    mistake: 'food, animals and dated sites not smoke-tested (review bug F)',
    from: { rev: '0e09c2d', files: ['scripts/smoke.sh'] },
    only: 'smoke',
    expect: ["'fauna'", "'food'", "'evidence'"],
  },
};
