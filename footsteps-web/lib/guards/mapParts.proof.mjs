// The mistakes mapParts.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'wired-into-the-page': {
    mistake: 'a layer wired straight into the map page, as every feature was (119 edits in 60 days, task 0038)',
    edit: ['footsteps-web/components/footsteps/FootstepsViz.tsx', "import { MapCanvas }", "import useSmokeLayer from './hooks/useSmokeLayer';\nimport { MapCanvas }"],
    expect: ['./hooks/useSmokeLayer'],
  },
  'map-held': {
    mistake: 'a function made in the map page that uses `map`, so old layers are never let go (task 0038)',
    edit: ['footsteps-web/components/footsteps/mapLayers.ts', 'for (const layer of MAP_LAYERS) layers.push(...layer.useLayers(map));', 'layers.push(...MAP_LAYERS.flatMap((layer) => layer.useLayers(map)));'],
    expect: ['no function made in it holds on to the map'],
  },
};
