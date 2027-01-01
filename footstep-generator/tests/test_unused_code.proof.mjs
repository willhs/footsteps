// The mistakes test_unused_code.py must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'dead-python-function': {
    mistake: 'a function left behind after its last caller went',
    edit: ['footstep-generator/fauna/timing.py', 'def year_to_last_ka(', 'def planted_unused_function():\n    return 1\n\n\ndef year_to_last_ka('],
    only: 'nothing_uses',
    expect: ['footstep-generator/fauna/timing.py#planted_unused_function: nothing uses it'],
  },
  'python-for-tests-only': {
    mistake: 'the Mega-Chad reader that only its tests still called (its callers went in November 2026)',
    from: { rev: '7b329d5', files: ['footstep-generator/past_water.py', 'footstep-generator/tests/test_past_water.py'] },
    only: 'nothing_uses',
    expect: ['footstep-generator/past_water.py#load_lake: only tests use it'],
  },
  'dead-python-module': {
    mistake: 'a helper module nothing imports (tests/test_utils.py was one, of 309 lines)',
    from: { rev: '7b329d5', files: ['footstep-generator/tests/test_utils.py'] },
    only: 'nothing_uses',
    expect: ['footstep-generator/tests/test_utils.py: nothing imports it or says to run it'],
  },
  'stale-python-exception': {
    mistake: 'an exception kept after the code it excused was gone',
    edit: ['scripts/unused_exceptions.json', '"footstep-generator/past_water.py#load_distance",', '"footstep-generator/past_water.py#load_distance", "footstep-generator/past_water.py#long_gone",'],
    only: 'still_reported',
    expect: ['long_gone'],
  },
};
