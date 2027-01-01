// The mistakes firstView.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'early-neighbours': {
    mistake: 'the neighbouring Earths loaded beside the one being waited for (d1f74d4)',
    edit: ['footsteps-web/components/footsteps/hooks/useTerrainLayers.ts', 'void afterFirstView().then(() => {', 'void Promise.resolve().then(() => {'],
    expect: ['only the years that show are asked for'],
  },
  'early-detail': {
    mistake: 'the terrain detail data loaded at a zoom that draws none of it (6a92a3d)',
    edit: ['footsteps-web/components/footsteps/hooks/useTerrainLayers.ts', "(look !== 'whole' || zoom >= DETAIL_MIN_ZOOM - 0.5)", 'true'],
    expect: ['only from the zoom that draws it'],
  },
};
