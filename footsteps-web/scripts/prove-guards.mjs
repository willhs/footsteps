// Shows that each codebase-wide check catches the mistake it was written for (docs/guides/common-mistakes.md): the check is run
// against a throwaway copy of the code with the mistake back in, taken from git history or put in by hand, and must fail for that
// reason. Nothing in the working tree is touched. Needs the git history, `pnpm install` and `poetry install`; not run in CI.
//   node footsteps-web/scripts/prove-guards.mjs [case ...]
import { execFileSync, spawnSync } from 'node:child_process';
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
  'hook-as-library': {
    mistake: 'who is in view imported from the grid hook instead of its owner (research 0032)',
    check: 'footsteps-web/lib/guards/gridHook.test.ts',
    edit: ['footsteps-web/components/footsteps/hooks/useHerds.ts', "from '../layers/groupsInView'", "from './useGridLayer'"],
    expect: ['hooks/useHerds.ts'],
  },
  'on-with-on': {
    mistake: 'scripts that compared a default-on flag "on" with "on" (039a8b9)',
    check: 'footsteps-web/lib/guards/proofScripts.test.ts',
    whole: { rev: '039a8b9~1', folder: 'footsteps-web' },
    expect: ['verify-food.mjs: &food=1', 'verify-shelters.mjs'],
  },
  'first-load': {
    mistake: 'the fields code statically imported into the first chunk (ae15fab)',
    check: 'footsteps-web/lib/guards/firstLoad.test.ts',
    whole: { rev: 'ae15fab~1', folder: 'footsteps-web' },
    expect: ['components/footsteps/layers/fields.ts, imported by'],
  },
  'own-cache': {
    mistake: 'a failed ground index kept until reload (fixed in 0e09c2d)',
    check: 'footsteps-web/lib/guards/loaders.test.ts',
    whole: { rev: '0e09c2d~1', folder: 'footsteps-web' },
    expect: ['useGroundIndex.ts: pending'],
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
};

function run(name) {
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
    const result = spawnSync(command, args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 });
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
for (const name of names) {
  const problem = run(name);
  if (problem) unproven++;
  console.log(`${problem ? 'NOT PROVEN' : 'caught    '}  ${name}: ${CASES[name].mistake}${problem ? `\n  ${problem}` : ''}`);
}
process.exit(unproven ? 1 : 0);
