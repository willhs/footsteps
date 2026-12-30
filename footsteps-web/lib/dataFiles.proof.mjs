// The mistakes dataFiles.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'typed-address': {
    mistake: 'a data address typed into a loader, so its ?v= can be missed (650c094)',
    edit: ['footsteps-web/components/footsteps/hooks/useFood.ts', "dataUrl('food', 'table')", "'/food/food.json'"],
    expect: ['useFood.ts: /food/food.json'],
  },
};
