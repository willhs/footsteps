// The mistakes buildsBlockNobody.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'cells-behind-build': {
    mistake: 'the fires wait for a whole year to be built (ce7913e, 4a5ebb1, e937e1b)',
    edit: ['footsteps-web/components/footsteps/hooks/gridLoader.ts', "quick.ask('grid'", "wholeYears.ask('grid'"],
    expect: ['● the fires are drawn', '● the warm-up gets its cells'],
  },
  'view-behind-build': {
    mistake: 'the groups in view wait for the whole map (e3c9d7d, e937e1b)',
    edit: ['footsteps-web/components/footsteps/hooks/gridLoader.ts', "quick.ask('view'", "wholeYears.ask('view'"],
    expect: ['● the groups in view are drawn'],
  },
  'labels-behind-build': {
    mistake: 'the labels wait for the whole year, not its cells (868b36e)',
    edit: ['footsteps-web/components/footsteps/hooks/useYearGrid.ts', '(early?.year === year ? early.cells : null)', 'null'],
    expect: ["● the labels have the year's cells"],
  },
};
