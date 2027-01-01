// The mistakes unusedCode.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'dead-file-tests-keep': {
    mistake: 'lib/countSource.ts, found dead days after its last caller went, with its test still importing it',
    from: { rev: '251d94b^', files: ['footsteps-web/lib/countSource.ts', 'footsteps-web/lib/provenance.test.ts'] },
    expect: ['lib/countSource.ts: only tests use it'],
  },
  'dead-file': {
    mistake: 'a file nothing imports at all',
    from: { rev: '251d94b^', files: ['footsteps-web/lib/countSource.ts'] },
    expect: ['lib/countSource.ts: nothing uses it'],
  },
  'dead-export': {
    mistake: 'an export nothing reads',
    edit: ['footsteps-web/lib/footwear.ts', 'export const FOOT =', 'export const PLANTED_UNUSED = 1;\nexport const FOOT ='],
    expect: ['lib/footwear.ts#PLANTED_UNUSED: nothing uses it'],
  },
  'dead-dependency': {
    mistake: 'a package nothing imports (@types/geojson was one)',
    edit: ['footsteps-web/package.json', '"@types/jest":', '"@types/geojson": "^7946.0.16",\n    "@types/jest":'],
    expect: ['package.json#@types/geojson: nothing uses it'],
  },
  'stale-exception': {
    mistake: 'an exception kept after the code it excused was gone',
    edit: ['scripts/unused_exceptions.json', '"lib/still.ts#resetStill"', '"lib/still.ts#resetStill", "lib/still.ts#longGone"'],
    expect: ['Stale in scripts/unused_exceptions.json', 'lib/still.ts#longGone'],
  },
};
