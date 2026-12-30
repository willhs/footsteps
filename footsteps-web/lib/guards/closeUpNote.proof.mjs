// The mistakes closeUpNote.test.tsx must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'label-silent-layer': {
    mistake: 'rivers and town streets drawn with no label (df642bf)',
    edit: ['footsteps-web/lib/close3dNote.ts', 'if (rivers) how.push(', 'if (false) how.push('],
    expect: ['"rivers"'],
  },
  'label-undrawn-layer': {
    mistake: 'the label names trees, fields or herds that are not drawn (review bug C)',
    edit: ['footsteps-web/lib/closeUp.ts', 'fields: groups && flags.fields && hasLandUse(view.year),', 'fields: flags.fields,'],
    expect: ['zoomed out to 9', 'before HYDE'],
  },
};
