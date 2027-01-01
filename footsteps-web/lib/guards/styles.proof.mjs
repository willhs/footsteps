// The mistakes styles.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'fat-globals': {
    mistake: 'every part styled in globals.css, 893 lines of it (task 0035)',
    from: { rev: '90a9038', files: ['footsteps-web/app/globals.css'] },
    expect: ['● keeps globals.css small', '● keeps class rules out of globals.css', '.time-slider-container (app/globals.css)'],
  },
  'dead-rule': {
    mistake: 'a rule left behind after the element it styled was redrawn (task 0035)',
    edit: ['footsteps-web/components/ui/type.css', '  .ov-note {', '  .ov-swatch {\n    width: 20px;\n  }\n  .ov-note {'],
    expect: ['.ov-swatch (components/ui/type.css): delete its rules'],
  },
};
