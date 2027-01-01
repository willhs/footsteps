// Every script here: what it proves or makes, and the files whose change calls for it (docs/ops/browser-checks.md).
// Read by scripts/check-browser.mjs; lib/browserChecks.test.ts pins which paths pick which, and that nothing is left out.
// No browser and no I/O here.
//
// The data shape:
//   Check  = { id, about, covers, needs }   scripts/checks/<id>.mjs, run by check-browser.mjs in its one browser
//   Script = { id, about, covers, kind, run }   pictures, measurements, files made and code checked: run by hand with `run`
//   covers = patterns from footsteps-web/ ('..' reaches the rest of the repository): '*' within a folder, '**' across them
//   needs  = what a check cannot run without:
//              'site'    a site to open: out/ on disk, or --base URL
//              'build'   out/ on disk (the check serves it itself, so --base does not do)
//              'data'    real population data: data/tiles/grid, --base or --data-from
//              'gpu'     a graphics card (--software tries it on the CPU)
//              'api'     the day API: --api, --base or --data-from

/** A change to any of these can change what every check sees. */
export const SHARED = [
  'scripts/browser.mjs',
  'scripts/check-browser.mjs',
  'scripts/checks/context.mjs',
  'scripts/static-server.mjs',
  'scripts/page-deck.mjs',
  'scripts/visual-lib.mjs',
  'next.config.js',
  'package.json',
  'pnpm-lock.yaml',
];

/** Changes no browser sees: unit tests, their fixtures and snapshots, and documents. */
export const UNSEEN = ['**/*.test.ts', '**/*.test.tsx', '**/*.testkit.ts', '**/__snapshots__/**', '**/*.md', '../**/*.md'];

/** The parts of the repository a browser can see: a change here that no check covers is said out loud. */
export const SEEN = ['app/**', 'components/**', 'lib/**', 'public/**'];

const HOOKS = 'components/footsteps/hooks';
const LAYERS = 'components/footsteps/layers';
const OVERLAYS = 'components/footsteps/overlays';

export const CHECKS = [
  {
    id: 'flags',
    about: 'Six scenes with each URL flag on and off: no console or page error, failed request or blank map (~25 min)',
    covers: [
      'app/page.tsx',
      'app/layout.tsx',
      'lib/flags.ts',
      'lib/flagRegistry.js',
      'lib/flagChoices.ts',
      'lib/pageFlags.ts',
      `${HOOKS}/usePageFlags.ts`,
      'components/footsteps/FootstepsViz.tsx',
      'components/footsteps/map*.ts*',
      'components/footsteps/mapState/**',
      'scripts/flags-lib.mjs',
    ],
    needs: ['site', 'data', 'gpu'],
  },
  {
    id: 'shared-links',
    about: 'At phone and desktop size: the address follows the map and opens the same picture, Back and Forward, broken links (made-up world, runs on a CPU)',
    covers: [
      'lib/address.ts',
      'lib/flags.ts',
      'lib/flagChoices.ts',
      'lib/viewLimits.ts',
      `${HOOKS}/useSharedAddress.ts`,
      `${HOOKS}/useGlobeViewState.ts`,
      'components/ui/useFeatureChoices.ts',
      'app/about/page.tsx',
      'app/not-found.tsx',
    ],
    needs: ['build'],
  },
  {
    id: 'close-up-visits',
    about: 'In and out of the 3D close-up: no loop left running, no graphics memory kept (made-up world, runs on a CPU)',
    covers: [
      `${LAYERS}/*Layer.ts`,
      `${LAYERS}/close3d/**`,
      `${HOOKS}/useCloseUp*.ts`,
      `${HOOKS}/useTerrainLayers.ts`,
      `${HOOKS}/useSmokeLayer.ts`,
      `${HOOKS}/useHerds.ts`,
      `${HOOKS}/useWildHerds.ts`,
      'lib/close3d.ts',
      'lib/closeUp*.ts',
      'lib/dem*.ts',
      'components/footsteps/FootstepsViz.tsx',
      'components/footsteps/mapLayers.ts',
      'scripts/made-up-world.mjs',
    ],
    needs: ['build'],
  },
  {
    id: 'fetch-cache',
    about: 'A failed fetch is asked again, and 40 terrain years keep only the last few era images in memory',
    covers: ['lib/loadOnce.ts', 'lib/dataImage.ts', 'lib/eraGround.ts', 'lib/habitatImages.ts', `${HOOKS}/useCloseUpGround.ts`, `${HOOKS}/useGroundIndex.ts`],
    needs: ['site', 'data', 'gpu'],
  },
  {
    id: 'first-visit',
    about: 'A first visit: opening view, hints that go once used, About page, share card, "How we know this" wording',
    covers: [
      'components/footsteps/FirstHints.tsx',
      'lib/hints.ts',
      'app/about/**',
      'app/layout.tsx',
      'lib/aboutText.ts',
      'lib/datasets.ts',
      'lib/datedNotes.ts',
      'lib/provenance.ts',
      'lib/howWeKnow.ts',
      `${OVERLAYS}/HowWeKnow.tsx`,
      'lib/share.ts',
      'public/share-card.jpg',
      'lib/constants.ts',
    ],
    needs: ['site', 'data', 'gpu'],
  },
  {
    id: 'phone-layout',
    about: 'On a phone: the sheet, tap explanations, North and Tilt, nothing covering anything',
    covers: [
      'components/ui/PhoneSheet.*',
      'lib/phoneSheet.ts',
      'components/ui/usePhone.ts',
      `${OVERLAYS}/CardColumn.tsx`,
      'components/footsteps/cardColumn.ts',
      'components/ui/TouchTitles.*',
      'lib/touchTitle.ts',
      'components/ui/CameraButtons.tsx',
      'lib/touchCamera.ts',
      'components/footsteps/views/MapCamera.tsx',
      'components/ui/*.css',
      'app/globals.css',
      'components/ui/MapControls.tsx',
      'components/ui/WhatToDraw.tsx',
      'components/ui/TimeBar.tsx',
      'components/ui/TimeOfDayDial.tsx',
    ],
    needs: ['site', 'data', 'gpu'],
  },
  {
    id: 'time-of-day',
    about: 'Night is darker than day in every look, day keeps its colour, no shader error, the dial darkens the map',
    covers: [
      'lib/timeOfDay.ts',
      'lib/sun*.ts',
      'lib/solarClock.ts',
      'lib/sky.ts',
      `${LAYERS}/NightExtension.ts`,
      `${LAYERS}/skyLight.ts`,
      `${HOOKS}/useSunDial.ts`,
      `${HOOKS}/useSolarClock.ts`,
      'components/ui/TimeOfDayDial.tsx',
    ],
    needs: ['site', 'data', 'gpu'],
  },
  {
    id: 'terrain',
    about: 'Terrain at three zooms; scrubbing time reloads no elevation and the world view asks for none',
    covers: [`${HOOKS}/useTerrainLayers.ts`, `${LAYERS}/Terrain*.ts`, 'lib/demTiles.ts', 'lib/terrainDetail.ts', 'lib/eraGround.ts'],
    needs: ['site', 'data', 'gpu'],
  },
  {
    id: 'settlements',
    about: 'Settlement spots draw with no console error or shader warning, and "How we know this" says how they are modelled',
    covers: [
      `${LAYERS}/settlement*.ts`,
      `${LAYERS}/site*.ts`,
      'lib/settlements.ts',
      'lib/howWeKnow.ts',
      `${HOOKS}/gridWorker.ts`,
      `${HOOKS}/gridData.ts`,
      'public/settlements.json',
      'public/sites/**',
      'public/water/**',
    ],
    needs: ['site', 'data', 'gpu'],
  },
  {
    id: 'households',
    about: 'Households at street zoom and the hovered regional group are drawn and explained, with no console error',
    covers: [
      `${LAYERS}/households.ts`,
      `${LAYERS}/units.ts`,
      `${LAYERS}/unitMorphVertex.ts`,
      `${LAYERS}/MorphScatterplotLayer.ts`,
      'lib/regionalGroup.ts',
      `${HOOKS}/useRegionalGroup.ts`,
    ],
    needs: ['site', 'data', 'gpu'],
  },
  {
    id: 'ages',
    about: 'A forager band and two farming villages have the modelled age mix, and a clicked person says it is modelled',
    covers: [`${LAYERS}/peopleGen.ts`, `${LAYERS}/personCard.ts`, 'lib/demography.*', 'lib/ageBands.ts', 'lib/waysOfLife.ts', `${OVERLAYS}/PersonPanel.tsx`],
    needs: ['site', 'data', 'gpu'],
  },
  {
    id: 'their-group',
    about: 'The person card shows "their group" for three places, and nothing with the flag off',
    covers: [
      'lib/theirGroup.ts',
      'lib/howTheyLived.ts',
      `${OVERLAYS}/PersonPanel.tsx`,
      `${OVERLAYS}/CardFacts.tsx`,
      `${OVERLAYS}/FeaturedPerson.tsx`,
      'public/groups.json',
      'public/dwellings.json',
    ],
    needs: ['site', 'data', 'gpu'],
  },
  {
    id: 'food',
    about: 'The hover card names modelled foods, and fetches no food table with the flag off',
    covers: ['lib/food.ts', `${HOOKS}/useFood.ts`, `${HOOKS}/useHoverPoint.ts`, 'lib/hoverCard.ts', `${OVERLAYS}/PlaceCard.tsx`, '../footstep-generator/food/export_web.py'],
    needs: ['site', 'data', 'gpu'],
  },
  {
    id: 'language-expansions',
    about: 'The hover card says which language was spreading, and fetches no table with the flag off',
    covers: ['lib/languageExpansions.ts', `${HOOKS}/useLanguageExpansions.ts`, 'public/languages/**', 'lib/hoverCard.ts', `${OVERLAYS}/PlaceCard.tsx`],
    needs: ['site', 'data', 'gpu'],
  },
  {
    id: 'languages',
    about: 'The hover card lists the languages recorded there from 1500, from the real atlas, and asks nothing before',
    covers: ['lib/languages.ts', `${HOOKS}/useLanguages.ts`, `${HOOKS}/useAnthropology.ts`, 'lib/hoverCard.ts', '../deploy/budgie/api/**'],
    needs: ['site', 'data', 'gpu', 'api'],
  },
  {
    id: 'webp-decode',
    about: 'Each browser engine decodes the population images to the levels Pillow reads',
    covers: [`${HOOKS}/gridData.ts`, 'lib/dataImage.ts', 'lib/peopleLevels.ts', '../footstep-generator/grid_image.py'],
    needs: ['data'],
  },
  {
    id: 'script-sheet',
    about: 'The same name in every script with the shipped fonts: no missing-glyph box (no build or data needed)',
    covers: ['lib/scripts.ts', 'lib/scriptFonts.ts', 'lib/scriptGlyphs.json', 'lib/names.ts', 'public/fonts/**', 'public/names/**'],
    needs: [],
  },
];

const EVERYTHING = ['app/**', 'components/**', 'lib/**', 'public/**'];
const CLOSE_UP = [`${LAYERS}/close3d/**`, `${LAYERS}/Close3DLayer.ts`, `${HOOKS}/useCloseUp*.ts`, 'lib/close3d.ts', 'lib/closeUp.ts'];
const DRAWING = ['components/footsteps/FootstepsViz.tsx', 'components/footsteps/map*.ts*', 'components/footsteps/mapState/**', `${HOOKS}/**`, `${LAYERS}/**`];
const FIRST_LOAD = ['app/**', 'lib/firstLoad*.ts', 'lib/lazyModule.ts', `${HOOKS}/useGridLayer.ts`, `${HOOKS}/usePresenceLayers.ts`, 'next.config.js', 'package.json'];

const script = (kind, id, run, about, covers) => ({ kind, id, run, about, covers });

export const SCRIPTS = [
  script('pictures', 'visual', 'pnpm visual', 'Fixed scenes, this checkout against main: run before committing anything that can move pixels', EVERYTHING),
  script('pictures', 'smoothness', 'pnpm smooth', 'Zooms in and drags the time bar; fails on sudden colour changes, dark dips and stutter', [
    `${HOOKS}/useTerrainLayers.ts`,
    `${HOOKS}/useCloseUpGround.ts`,
    `${HOOKS}/useYearCrossfade.ts`,
    `${HOOKS}/useUnitMorph.ts`,
    `${LAYERS}/Terrain*.ts`,
    'components/footsteps/views/MapCamera.tsx',
    'lib/demTiles.ts',
    'lib/demLod.ts',
  ]),
  script('pictures', 'map-layers', 'node scripts/map-layers.mjs --save DIR (per build), then --compare', 'Every layer, input and pixel of two builds: for changes that must not alter the picture', DRAWING),
  script('pictures', 'closeup-review', 'node scripts/closeup-review.mjs --base URL --out DIR', 'Each close-up feature on and off on a deployed site, with the share of pixels that differ', CLOSE_UP),
  script('pictures', 'alive-shots', 'node scripts/alive-shots.mjs shots', 'Following a day, wild herds and sound: pictures, clips and frame rates', [
    'lib/followDay.ts',
    'lib/wildHerds.ts',
    'lib/sound*.ts',
    `${HOOKS}/useFollowDay.ts`,
    `${HOOKS}/useWildHerds.ts`,
    `${HOOKS}/useSoundscape.ts`,
    `${LAYERS}/WildHerdLayer.ts`,
  ]),
  script('pictures', 'avatar-shots', 'node scripts/avatar-shots.mjs DIR', 'The 3D person in the card, off and on, with bytes, first frame and frame rate', [
    'lib/avatar*.ts',
    'lib/wardrobe/**',
    `${OVERLAYS}/Avatar3D.tsx`,
    `${OVERLAYS}/avatar*.ts`,
    'public/avatar/**',
  ]),
  script('pictures', 'dwelling-shots', 'node scripts/dwelling-shots.mjs --out DIR', 'One village with shelters off, as now and with each option', [
    'lib/dwelling*.ts',
    `${LAYERS}/shelters.ts`,
    `${LAYERS}/close3d/shelterFeature.ts`,
    'public/dwellings.json',
  ]),
  script('pictures', 'fields-shots', 'node scripts/fields-shots.mjs --out DIR', 'Close-up fields, gardens and paths, off and on (--flag herds for another look)', [
    `${LAYERS}/field*.ts`,
    `${LAYERS}/herds.ts`,
    `${LAYERS}/close3d/landFeature.ts`,
  ]),
  script('pictures', 'ice-shots', 'node scripts/ice-shots.mjs --out DIR', 'Dated ice sheets, off and on', ['lib/iceSheets.ts', `${LAYERS}/IceLayer.ts`, `${HOOKS}/useIceAt.ts`, 'public/ice/**']),
  script('pictures', 'pastwater-shots', 'node scripts/pastwater-shots.mjs --out DIR', 'Past lakes and coasts, off and on', ['lib/pastWater.ts', 'lib/greenSahara.ts', 'public/pastwater/**']),
  script('pictures', 'sky-shots', 'node scripts/sky-shots.mjs --out DIR', 'Close-up light, sky and water, off and on', ['lib/sky.ts', `${LAYERS}/skyLight.ts`, 'lib/sunShadow.ts']),
  script('pictures', 'smoke-shots', 'node scripts/smoke-shots.mjs --out DIR', 'Hearth smoke and firelight, off and on', ['lib/hearths.ts', `${LAYERS}/SmokeLayer.ts`, `${HOOKS}/useSmokeLayer.ts`]),
  script('pictures', 'weather-shots', 'node scripts/weather-shots.mjs --out DIR', 'Cloud shadows and gusts: stills, a frame sequence and (--fps) frame rates', ['lib/weather.ts', `${LAYERS}/groundDetail.ts`]),
  script('pictures', 'terrain-detail-shots', 'node scripts/terrain-detail-shots.mjs out DIR', 'The terrain colour pyramid, off and on', ['lib/terrainDetail.ts', `${LAYERS}/TerrainDetailLayer.ts`]),
  script('pictures', 'phone-check', 'node scripts/phone-check.mjs --out DIR', 'Five scenes on a slowed phone: screenshots, overlaps, targets, frame rates', ['components/ui/**', `${OVERLAYS}/**`]),
  script('measure', 'first-load', 'node scripts/first-load.mjs', 'What a cold first visit costs: bytes, first globe, first people', FIRST_LOAD),
  script('measure', 'first-load-budget', 'pnpm check:first-load-js', 'The JavaScript every visit downloads, against its budget (CI runs it; no browser)', FIRST_LOAD),
  script('measure', 'measure-warmup', 'node scripts/measure-warmup.mjs --base URL', 'What the background warm-up of other years costs', [`${HOOKS}/usePresenceLayers.ts`]),
  script('measure', 'measure-fps', 'node scripts/measure-fps.mjs --base URL', 'Close-up frame rate, and the cost of each feature', CLOSE_UP),
  script('measure', 'measure-view', 'node scripts/measure-view.mjs --serve DIR', 'Frame rate and long tasks over pan, zoom and scrub (--trees DIR: tree placement)', [`${LAYERS}/TreeLayer.ts`, `${HOOKS}/useGridLayer.ts`, 'lib/trees.ts']),
  script('measure', 'measure-ground', 'node scripts/measure-ground.mjs URL DIR', 'Ground surface detail off and on: pictures and frame times', [`${LAYERS}/groundDetail.ts`]),
  script('measure', 'terrain-bench', 'node scripts/terrain-bench.mjs', 'Time to detail, frame rate and texel size over fixed camera paths', [`${HOOKS}/useTerrainLayers.ts`, `${LAYERS}/Terrain*.ts`, 'lib/terrainDetail.ts', 'lib/demTiles.ts']),
  script('measure', 'speed', 'node scripts/speed.mjs', 'Is this branch faster or slower than main: the settlement model and close-up people, timed in Chromium', [
    `${LAYERS}/peopleGen.ts`,
    `${LAYERS}/settlement*.ts`,
    `${LAYERS}/site*.ts`,
    `${HOOKS}/correctWorld.ts`,
    `${HOOKS}/gridData.ts`,
    `${HOOKS}/useStreetScene.ts`,
  ]),
  script('code', 'replay', 'node scripts/replay.mjs MODULE FUNCTION --args year,lat,lon', 'Where a function’s answers differ from main’s, over places and years (no browser)', []),
  script('code', 'break', "node scripts/break.mjs FILE --edit 'now' 'broken'", 'Which deliberate mistakes in a file no test catches (no browser)', []),
  script('file', 'share-card', 'node scripts/share-card.mjs', 'Rewrites public/share-card.jpg from the opening view', ['lib/share.ts', 'lib/constants.ts']),
  script('file', 'tree-atlas', 'node scripts/tree-atlas.mjs', 'Rewrites public/trees/atlas.webp', ['lib/trees.ts', 'scripts/tree-atlas.mjs']),
  script('file', 'prove-guards', 'node scripts/prove-guards.mjs', 'Shows each codebase-wide check catches its past mistake (no browser)', []),
];

/** Modules other scripts import, and `pnpm test`'s own runner: nothing to run here. */
export const LIBRARIES = [
  'app-modules',
  'break-lib',
  'browser',
  'check-browser',
  'counts',
  'first-load-markers',
  'flag-query',
  'flags-lib',
  'jest',
  'made-up-world',
  'measure-lib',
  'measure-trees',
  'page-deck',
  'registry',
  'replay-lib',
  'smoothness-lib',
  'smoothness-page',
  'speed-cases',
  'speed-lib',
  'static-server',
  'terrain-bench-lib',
  'trees',
  'visual-before',
  'visual-lib',
];

/** The file a script's id names, when it is not `<id>.mjs`. */
export const FILES = { smoothness: 'smoothness.mjs', visual: 'visual.mjs' };

const WEB_DIR = 'footsteps-web';

/** A repository path as `covers` sees it: from footsteps-web/. */
export const fromWeb = (file) => (file.startsWith(`${WEB_DIR}/`) ? file.slice(WEB_DIR.length + 1) : `../${file}`);

const patterns = new Map();
function regex(pattern) {
  if (!patterns.has(pattern)) {
    const source = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/|\*\*|\*/g, (m) => (m === '**/' ? '(?:.*/)?' : m === '**' ? '.*' : '[^/]*'));
    patterns.set(pattern, new RegExp(`^${source}$`));
  }
  return patterns.get(pattern);
}

export const matches = (path, list) => list.some((pattern) => regex(pattern).test(path));

/** Where a check lives, from footsteps-web/. */
export const checkFile = (check) => `scripts/checks/${check.id}.mjs`;

/**
 * What a change calls for. `files` are repository paths. Returns the checks to run, the scripts worth running by hand, and the
 * changed files a browser can see that no check covers.
 */
export function select(files) {
  const seen = files.map(fromWeb).filter((f) => !matches(f, UNSEEN));
  const everything = seen.some((f) => SHARED.includes(f));
  const checks = CHECKS.filter((c) => everything || seen.some((f) => f === checkFile(c) || matches(f, c.covers)));
  const scripts = SCRIPTS.filter((s) => seen.some((f) => f === `scripts/${FILES[s.id] ?? `${s.id}.mjs`}` || matches(f, s.covers)));
  const uncovered = everything ? [] : seen.filter((f) => matches(f, SEEN) && !CHECKS.some((c) => matches(f, c.covers))).map((f) => `${WEB_DIR}/${f}`);
  return { checks, scripts, uncovered };
}
