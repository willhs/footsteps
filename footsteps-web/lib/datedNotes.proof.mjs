// The mistakes datedNotes.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'unseen-ice': {
    mistake: 'a note about ice that is not on screen (fd11f8c)',
    edit: ['footsteps-web/lib/datedNotes.ts', 'on.ice && inView.ice ?', 'on.ice ?'],
    expect: ['ice and lakes off screen are not spoken of'],
  },
};
