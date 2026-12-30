// The mistakes gridHook.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'hook-as-library': {
    mistake: 'who is in view imported from the grid hook instead of its owner (research 0032)',
    edit: ['footsteps-web/components/footsteps/hooks/useHerds.ts', "from '../layers/groupsInView'", "from './useGridLayer'"],
    expect: ['hooks/useHerds.ts'],
  },
};
