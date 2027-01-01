// The mistakes useTerrainLayers.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'ice-twice': {
    mistake: 'the same ice patches given to deck.gl twice, under one id (bb4daa2)',
    edit: ['footsteps-web/components/footsteps/hooks/useTerrainLayers.ts', 'of iceDraws(iceShown, otherIce, handover?.share ?? 0))', 'of [...iceDraws(iceShown, otherIce, handover?.share ?? 0), ...iceDraws(iceShown, null, 0)])'],
    expect: ['each patch once'],
  },
  'blank-earth': {
    mistake: 'no Earth while the next one loads (ec6cfe6)',
    edit: ['footsteps-web/components/footsteps/hooks/useTerrainLayers.ts', 'const lower = shown && bitmaps.get(shown.y0);', 'const lower = shown && bitmaps.get(d0);'],
    expect: ['the Earth on screen stays until the next one is in'],
  },
  'past-water-given-up': {
    mistake: 'one dropped connection turning past-water pictures off for the session',
    edit: ['footsteps-web/components/footsteps/hooks/useTerrainLayers.ts', '(first = fetch(url)).then((r) => r.ok))', '(first = fetch(url)).then((r) => r.ok, () => false))'],
    expect: ['past-water pictures are asked for again'],
  },
};
