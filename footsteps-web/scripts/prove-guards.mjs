// Shows that each codebase-wide check catches the mistake it was written for (docs/guides/common-mistakes.md): the check is run
// against a throwaway copy of the code with the mistake back in, taken from git history or put in by hand, and must fail for that
// reason. Nothing in the working tree is touched. Needs the git history, `pnpm install` and `poetry install`; not run in CI.
//   node footsteps-web/scripts/prove-guards.mjs [case ...]
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TREE = ['footsteps-web', 'footstep-generator', 'scripts', 'deploy'];
const SKIP = /(^|\/)(node_modules|\.next|out|data|__pycache__|test-results|visual-out)$/;
const COLOUR = /\x1b\[[0-9;]*m/g;

const git = (...args) => execFileSync('git', args, { cwd: ROOT, maxBuffer: 1 << 28 });

/** A copy of the code: today's, or with `whole` a folder as it was at a commit. */
function copy(whole) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-'));
  for (const folder of TREE) {
    if (whole?.folder === folder) continue;
    fs.cpSync(path.join(ROOT, folder), path.join(dir, folder), { recursive: true, filter: (from) => !SKIP.test(path.relative(ROOT, from)) });
  }
  if (whole) execFileSync('tar', ['-x', '-C', dir], { input: git('archive', whole.rev, whole.folder) });
  fs.rmSync(path.join(dir, 'footsteps-web/node_modules'), { recursive: true, force: true });
  fs.symlinkSync(path.join(ROOT, 'footsteps-web/node_modules'), path.join(dir, 'footsteps-web/node_modules'));
  return dir;
}

/**
 * `check`: the test file. `whole`: run it on the code of that commit. `from`: put these files back as they were at a commit.
 * `edit`: put the mistake in by hand. `expect`: what the failure must name, so it fails for the right reason.
 */
const CASES = {
  'flags-listed-again': {
    mistake: 'every flag typed again in the page, close-up and menu lists (task 0050)',
    check: 'footsteps-web/lib/guards/flagLists.test.ts',
    from: { rev: 'fcb29234', files: ['footsteps-web/lib/pageFlags.ts', 'footsteps-web/lib/closeUp.ts', 'footsteps-web/lib/flagChoices.ts'] },
    expect: ['lib/pageFlags.ts: ', 'lib/closeUp.ts: ', 'lib/flagChoices.ts: '],
  },
  'label-silent-layer': {
    mistake: 'rivers and town streets drawn with no label (df642bf)',
    check: 'footsteps-web/lib/guards/closeUpNote.test.tsx',
    edit: ['footsteps-web/lib/close3dNote.ts', 'if (rivers) how.push(', 'if (false) how.push('],
    expect: ['"rivers"'],
  },
  'label-undrawn-layer': {
    mistake: 'the label names trees, fields or herds that are not drawn (review bug C)',
    check: 'footsteps-web/lib/guards/closeUpNote.test.tsx',
    edit: ['footsteps-web/lib/closeUp.ts', 'fields: groups && flags.fields && hasLandUse(view.year),', 'fields: flags.fields,'],
    expect: ['zoomed out to 9', 'before HYDE'],
  },
  'people-in-lakes': {
    mistake: 'people standing in a past lake (review bug B)',
    check: 'footsteps-web/lib/guards/dryGround.test.ts',
    edit: ['footsteps-web/components/footsteps/layers/peopleGen.ts', 'const standing = stands(wet, p.position, p.dwelling);', 'const standing = true;'],
    expect: ['people: none in the lake'],
  },
  'huts-in-lakes': {
    mistake: 'huts drawn without asking where the water is (41a4d97)',
    check: 'footsteps-web/lib/guards/dryGround.test.ts',
    edit: ['footsteps-web/components/footsteps/layers/close3d/shelterFeature.ts', 'if (h === null || !stands(wet, shelter.position)) continue;', 'if (h === null) continue;'],
    expect: ['dwellings: none in the lake'],
  },
  'big-file': {
    mistake: 'the wardrobe as one file of 58 KB (split in December 2026)',
    check: 'footsteps-web/lib/guards/fileSize.test.ts',
    from: { rev: '72168a9', files: ['footsteps-web/lib/wardrobe.ts'] },
    expect: ['lib/wardrobe.ts is'],
  },
  'fat-globals': {
    mistake: 'every part styled in globals.css, 893 lines of it (task 0035)',
    check: 'footsteps-web/lib/guards/styles.test.ts',
    from: { rev: '90a9038', files: ['footsteps-web/app/globals.css'] },
    expect: ['● keeps globals.css small', '● keeps class rules out of globals.css', '.time-slider-container (app/globals.css)'],
  },
  'dead-rule': {
    mistake: 'a rule left behind after the element it styled was redrawn (task 0035)',
    check: 'footsteps-web/lib/guards/styles.test.ts',
    edit: ['footsteps-web/components/ui/type.css', '  .ov-note {', '  .ov-swatch {\n    width: 20px;\n  }\n  .ov-note {'],
    expect: ['.ov-swatch (components/ui/type.css): delete its rules'],
  },
  'hook-as-library': {
    mistake: 'who is in view imported from the grid hook instead of its owner (research 0032)',
    check: 'footsteps-web/lib/guards/gridHook.test.ts',
    edit: ['footsteps-web/components/footsteps/hooks/useHerds.ts', "from '../layers/groupsInView'", "from './useGridLayer'"],
    expect: ['hooks/useHerds.ts'],
  },
  'wired-into-the-page': {
    mistake: 'a layer wired straight into the map page, as every feature was (119 edits in 60 days, task 0038)',
    check: 'footsteps-web/lib/guards/mapParts.test.ts',
    edit: ['footsteps-web/components/footsteps/FootstepsViz.tsx', "import { MapCanvas }", "import useSmokeLayer from './hooks/useSmokeLayer';\nimport { MapCanvas }"],
    expect: ['./hooks/useSmokeLayer'],
  },
  'map-held': {
    mistake: 'a function made in the map page that uses `map`, so old layers are never let go (task 0038)',
    check: 'footsteps-web/lib/guards/mapParts.test.ts',
    edit: ['footsteps-web/components/footsteps/mapLayers.ts', 'for (const layer of MAP_LAYERS) layers.push(...layer.useLayers(map));', 'layers.push(...MAP_LAYERS.flatMap((layer) => layer.useLayers(map)));'],
    expect: ['no function made in it holds on to the map'],
  },
  'on-with-on': {
    mistake: 'scripts that compared a default-on flag "on" with "on" (039a8b9)',
    check: 'footsteps-web/lib/guards/proofScripts.test.ts',
    whole: { rev: '039a8b9~1', folder: 'footsteps-web' },
    expect: ['verify-food.mjs: &food=1', 'verify-shelters.mjs'],
  },
  'raw-head-count': {
    mistake: 'a guessed head count printed by the component itself, past lib/estimate.ts',
    check: 'footsteps-web/lib/guards/rawNumbers.test.ts',
    edit: ['footsteps-web/components/footsteps/overlays/OtherHumansTooltip.tsx', 'about {headCount(band.people)} people', 'about {band.people} people'],
    expect: ['OtherHumansTooltip.tsx', 'band.people (a head count)'],
  },
  'first-load': {
    mistake: 'the fields code statically imported into the first chunk (ae15fab)',
    check: 'footsteps-web/lib/guards/firstLoad.test.ts',
    whole: { rev: 'ae15fab~1', folder: 'footsteps-web' },
    expect: ['components/footsteps/layers/fields.ts, imported by'],
  },
  'first-load-fields-part': {
    mistake: 'a constant taken straight from one part of the fields code, pulling it into the first chunk (the ae15fab slip, after the split)',
    check: 'footsteps-web/lib/guards/firstLoad.test.ts',
    edit: ['footsteps-web/components/footsteps/hooks/useLand.ts', "import useFood from './useFood';", "import useFood from './useFood';\nexport { BLOCK_M } from '../layers/fieldShapes';"],
    expect: ['components/footsteps/layers/fieldShapes.ts, imported by components/footsteps/hooks/useLand.ts'],
  },
  'own-cache': {
    mistake: 'a failed ground index kept until reload (fixed in 0e09c2d)',
    check: 'footsteps-web/lib/guards/loaders.test.ts',
    whole: { rev: '0e09c2d~1', folder: 'footsteps-web' },
    expect: ['useGroundIndex.ts: pending'],
  },
  'typed-depth': {
    mistake: 'the 3D ground pulled forward over the fields lying on it (d5a34ef)',
    check: 'footsteps-web/components/footsteps/layers/closeUpDepth.test.ts',
    edit: ['footsteps-web/components/footsteps/layers/Close3DLayer.ts', '...THE_GROUND,', 'parameters: THE_GROUND.parameters,'],
    expect: ['inFront'],
  },
  'layer-rules-off': {
    mistake: 'the lint rules for depth, plain images and the glide switched off',
    check: 'footsteps-web/lib/guards/layerRules.test.ts',
    from: { rev: '660392f', files: ['footsteps-web/.eslintrc.json'] },
    expect: ['depth outside stacking.ts is refused', 'a plain BitmapLayer is refused', 'a second glide between data years is refused'],
  },
  'idle-glide': {
    mistake: 'an animation frame every frame with nothing on screen to glide (bb4daa2)',
    check: 'footsteps-web/components/footsteps/hooks/usePairProgress.test.ts',
    edit: ['footsteps-web/components/footsteps/hooks/usePairProgress.ts', ': Infinity);', ': 1);'],
    expect: ['with nothing held, a jump in time asks for no animation frame'],
  },
  'unseen-ice': {
    mistake: 'a note about ice that is not on screen (fd11f8c)',
    check: 'footsteps-web/lib/datedNotes.test.ts',
    edit: ['footsteps-web/lib/datedNotes.ts', 'on.ice && inView.ice ?', 'on.ice ?'],
    expect: ['ice and lakes off screen are not spoken of'],
  },
  'early-neighbours': {
    mistake: 'the neighbouring Earths loaded beside the one being waited for (d1f74d4)',
    check: 'footsteps-web/lib/guards/firstView.test.ts',
    edit: ['footsteps-web/components/footsteps/hooks/useTerrainLayers.ts', 'void afterFirstView().then(() => {', 'void Promise.resolve().then(() => {'],
    expect: ['only the years that show are asked for'],
  },
  'early-detail': {
    mistake: 'the terrain detail data loaded at a zoom that draws none of it (6a92a3d)',
    check: 'footsteps-web/lib/guards/firstView.test.ts',
    edit: ['footsteps-web/components/footsteps/hooks/useTerrainLayers.ts', "(look !== 'whole' || zoom >= DETAIL_MIN_ZOOM - 0.5)", 'true'],
    expect: ['only from the zoom that draws it'],
  },
  'pan-rebuild': {
    mistake: 'everyone in view made again on a small pan (fixed in feaa1da)',
    check: 'footsteps-web/components/footsteps/layers/peopleGen.test.ts',
    edit: ['footsteps-web/components/footsteps/layers/peopleGen.ts', 'let entry = last?.get(key);', 'let entry: CachedGroup | undefined;'],
    expect: ['keeps the people of the groups still in view'],
  },
  'ice-twice': {
    mistake: 'the same ice patches given to deck.gl twice, under one id (bb4daa2)',
    check: 'footsteps-web/components/footsteps/hooks/useTerrainLayers.test.ts',
    edit: ['footsteps-web/components/footsteps/hooks/useTerrainLayers.ts', 'of iceDraws(iceShown, otherIce, handover?.share ?? 0))', 'of [...iceDraws(iceShown, otherIce, handover?.share ?? 0), ...iceDraws(iceShown, null, 0)])'],
    expect: ['each patch once'],
  },
  'blank-earth': {
    mistake: 'no Earth while the next one loads (ec6cfe6)',
    check: 'footsteps-web/components/footsteps/hooks/useTerrainLayers.test.ts',
    edit: ['footsteps-web/components/footsteps/hooks/useTerrainLayers.ts', 'const lower = shown && bitmaps.get(shown.y0);', 'const lower = shown && bitmaps.get(d0);'],
    expect: ['the Earth on screen stays until the next one is in'],
  },
  'past-water-given-up': {
    mistake: 'one dropped connection turning past-water pictures off for the session',
    check: 'footsteps-web/components/footsteps/hooks/useTerrainLayers.test.ts',
    edit: ['footsteps-web/components/footsteps/hooks/useTerrainLayers.ts', '(first = fetch(url)).then((r) => r.ok))', '(first = fetch(url)).then((r) => r.ok, () => false))'],
    expect: ['past-water pictures are asked for again'],
  },
  'mount-missing': {
    mistake: 'the food folder published but not mounted (6da19a4)',
    check: 'footstep-generator/tests/test_deploy_wiring.py',
    from: { rev: '6da19a4~1', files: ['deploy/budgie/docker-compose.yml'] },
    only: 'mounted',
    expect: ["'food': 0"],
  },
  'mount-twice': {
    mistake: 'the food folder mounted twice (68feb4b)',
    check: 'footstep-generator/tests/test_deploy_wiring.py',
    from: { rev: '68feb4b~1', files: ['deploy/budgie/docker-compose.yml'] },
    only: 'mounted',
    expect: ["'food': 2"],
  },
  'smoke-misses': {
    mistake: 'food, animals and dated sites not smoke-tested (review bug F)',
    check: 'footstep-generator/tests/test_deploy_wiring.py',
    from: { rev: '0e09c2d', files: ['scripts/smoke.sh'] },
    only: 'smoke',
    expect: ["'fauna'", "'food'", "'evidence'"],
  },
  // Checks that came with their fix, shown the same way.
  'cards-vs-map': {
    mistake: 'person cards calling crowded places foragers where the map farms them (e5ef28e)',
    check: 'footstep-generator/tests/test_anthropology.py',
    edit: ['deploy/budgie/api/atlas_measured.py','return "farming" if settled >= SETTLED_MAJORITY else "foraging"', 'return "foraging"'],
    only: 'uniform_cell',
    expect: ['RECORDED_DIFFERENCES'],
  },
  'typed-address': {
    mistake: 'a data address typed into a loader, so its ?v= can be missed (650c094)',
    check: 'footsteps-web/lib/dataFiles.test.ts',
    edit: ['footsteps-web/components/footsteps/hooks/useFood.ts', "dataUrl('food', 'table')", "'/food/food.json'"],
    expect: ['useFood.ts: /food/food.json'],
  },
  'age-typed': {
    mistake: 'the ages of a child typed into the card again, as before lib/ageBands.ts',
    check: 'footsteps-web/lib/guards/routineRules.test.ts',
    from: { rev: '7e07ba2', files: ['footsteps-web/components/footsteps/layers/personCard.ts'] },
    expect: ['personCard.ts: age: p.age < 13'],
  },
  'legs-walked-again': {
    mistake: 'the follow-a-day player working out the legs of a trip itself',
    check: 'footsteps-web/lib/guards/routineRules.test.ts',
    from: { rev: '7e07ba2', files: ['footsteps-web/lib/followDay.ts'] },
    expect: ['lib/followDay.ts: pace: WALK_MS'],
  },
  'now-put-together': {
    mistake: 'the 3D figure putting together what a person is doing now',
    check: 'footsteps-web/lib/guards/routineRules.test.ts',
    from: { rev: '7e07ba2', files: ['footsteps-web/components/footsteps/overlays/Avatar3D.tsx'] },
    expect: ['Avatar3D.tsx: now: stateAt(planOf('],
  },
  'cells-behind-build': {
    mistake: 'the fires wait for a whole year to be built (ce7913e, 4a5ebb1, e937e1b)',
    check: 'footsteps-web/lib/guards/buildsBlockNobody.test.ts',
    edit: ['footsteps-web/components/footsteps/hooks/gridLoader.ts', "quick.ask('grid'", "wholeYears.ask('grid'"],
    expect: ['● the fires are drawn', '● the warm-up gets its cells'],
  },
  'view-behind-build': {
    mistake: 'the groups in view wait for the whole map (e3c9d7d, e937e1b)',
    check: 'footsteps-web/lib/guards/buildsBlockNobody.test.ts',
    edit: ['footsteps-web/components/footsteps/hooks/gridLoader.ts', "quick.ask('view'", "wholeYears.ask('view'"],
    expect: ['● the groups in view are drawn'],
  },
  'labels-behind-build': {
    mistake: 'the labels wait for the whole year, not its cells (868b36e)',
    check: 'footsteps-web/lib/guards/buildsBlockNobody.test.ts',
    edit: ['footsteps-web/components/footsteps/hooks/useYearGrid.ts', '(early?.year === year ? early.cells : null)', 'null'],
    expect: ["● the labels have the year's cells"],
  },
};

async function run(name) {
  const { check, whole, from, edit, only, expect } = CASES[name];
  const dir = copy(whole);
  try {
    if (whole) fs.cpSync(path.join(ROOT, check), path.join(dir, check), { recursive: true });
    for (const file of from?.files ?? []) fs.writeFileSync(path.join(dir, file), git('show', `${from.rev}:${file}`));
    if (edit) {
      const [file, was, now] = edit;
      const text = fs.readFileSync(path.join(dir, file), 'utf8');
      if (!text.includes(was)) return `the text to edit is gone from ${file}`;
      fs.writeFileSync(path.join(dir, file), text.replace(was, now));
    }
    const [command, args, cwd] = check.endsWith('.py')
      ? ['poetry', ['run', 'pytest', path.join(dir, check), '-q', '-vv', '-p', 'no:cacheprovider', ...(only ? ['-k', only] : [])], ROOT]
      : ['pnpm', ['test', check.replace('footsteps-web/', '')], path.join(dir, 'footsteps-web')];
    const result = await new Promise((done) =>
      execFile(command, args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }, (error, stdout, stderr) => done({ status: error ? 1 : 0, stdout, stderr })),
    );
    const output = `${result.stdout}${result.stderr}`.replace(COLOUR, '');
    if (result.status === 0) return 'the check passed with the mistake in';
    const unsaid = expect.filter((text) => !output.includes(text));
    return unsaid.length ? `it failed, but not for this reason (no ${unsaid.join(', ')}):\n${output.slice(-3000)}` : null;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CASES);
let unproven = 0;
/** Cases run at once, each in its own copy of the code. */
const AT_ONCE = 4;
const queue = [...names];
const work = async () => {
  for (let name = queue.shift(); name; name = queue.shift()) {
    const problem = await run(name);
    if (problem) unproven++;
    console.log(`${problem ? 'NOT PROVEN' : 'caught    '}  ${name}: ${CASES[name].mistake}${problem ? `\n  ${problem}` : ''}`);
  }
};
await Promise.all(Array.from({ length: AT_ONCE }, work));
process.exit(unproven ? 1 : 0);
