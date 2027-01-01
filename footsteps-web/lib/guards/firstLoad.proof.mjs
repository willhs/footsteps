// The mistakes firstLoad.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'first-load': {
    mistake: 'the fields code statically imported into the first chunk (ae15fab)',
    whole: { rev: 'ae15fab~1', folder: 'footsteps-web' },
    expect: ['components/footsteps/layers/fields.ts, imported by'],
  },
  'first-load-fields-part': {
    mistake: 'a constant taken straight from one part of the fields code, pulling it into the first chunk (the ae15fab slip, after the split)',
    edit: ['footsteps-web/components/footsteps/hooks/useLand.ts', "import useFood from './useFood';", "import useFood from './useFood';\nexport { BLOCK_M } from '../layers/fieldShapes';"],
    expect: ['components/footsteps/layers/fieldShapes.ts, imported by components/footsteps/hooks/useLand.ts'],
  },
};
