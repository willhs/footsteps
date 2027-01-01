// Shows that each codebase-wide check catches the mistake it was written for (docs/guides/common-mistakes.md): the check is run
// against a throwaway copy of the code with the mistake back in, taken from git history or put in by hand, and must fail for that
// reason. Nothing in the working tree is touched. Needs the git history, `pnpm install` and `poetry install`; not run in CI.
//   node footsteps-web/scripts/prove-guards.mjs [case ...]
//
// The mistakes are kept beside their checks, not here: `x.proof.mjs` beside `x.test.ts`, `x.test.tsx` or `x.py` exports
// `proofs`, a case for each mistake, found by this script. Every test in GUARDS must have one. A case is:
//   'short-name': {
//     mistake: what went wrong,
//     edit: [file, text there now, the same with the mistake in],  put the mistake in by hand
//     from: { rev, files },                                        or put these files back as they were at a commit
//     whole: { rev, folder },                                      or run today's check on a folder as it was at a commit
//     only: pytest's -k (a .py check),
//     expect: [text the failure must print],                       so it fails for the right reason
//   }
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// The docs and workflows too: a check may read which scripts they say to run (test_unused_code.py does).
const TREE = ['footsteps-web', 'footstep-generator', 'scripts', 'deploy', 'docs', '.github', '.gent', 'README.md'];
const SKIP = /(^|\/)(node_modules|\.next|out|data|__pycache__|test-results|visual-out)$/;
const COLOUR = /\x1b\[[0-9;]*m/g;
/** The folder of codebase-wide checks: a test here with no case fails the run. */
const GUARDS = 'footsteps-web/lib/guards/';
const PROOF = '.proof.mjs';
/** What a proof file can be beside. */
const CHECK_ENDINGS = ['.test.ts', '.test.tsx', '.py'];
const KEYS = ['mistake', 'edit', 'from', 'whole', 'only', 'expect'];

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

/** What is wrong with the way one case is written. A case that cannot fail for its reason proves nothing. */
function faults(check, proof) {
  const found = Object.keys(proof).filter((key) => !KEYS.includes(key)).map((key) => `has an unknown \`${key}\``);
  if (!proof.mistake) found.push('says no `mistake`');
  if (!proof.edit && !proof.from && !proof.whole) found.push('puts no mistake in: give it `edit`, `from` or `whole`');
  if (!proof.expect?.length || !proof.expect.every(Boolean)) found.push('names nothing in `expect`');
  if (proof.only && !check.endsWith('.py')) found.push('has `only`, which is for a .py check');
  return found;
}

const example = `    export const proofs = {
      'short-name': {
        mistake: 'what went wrong',
        edit: ['path/from/the/repository/root', 'text there now', 'the same with the mistake in'], // or from: { rev, files }
        expect: ['text the failure must print'],
      },
    };`;

/** Every case in the repository by name, and what keeps the run from starting. */
async function discover() {
  const files = git('ls-files', '-z', '--cached', '--others', '--exclude-standard').toString().split('\0');
  const there = new Set(files.filter((file) => file && fs.existsSync(path.join(ROOT, file))));
  const cases = new Map();
  const problems = [];
  const proven = new Set();
  for (const file of [...there].filter((f) => f.endsWith(PROOF)).sort()) {
    const check = CHECK_ENDINGS.map((ending) => file.slice(0, -PROOF.length) + ending).find((c) => there.has(c));
    if (!check) {
      problems.push(`${file} has no check beside it: name it after its x.test.ts, x.test.tsx or x.py.`);
      continue;
    }
    const { proofs = {} } = await import(pathToFileURL(path.join(ROOT, file)));
    // A misspelt or empty export would otherwise drop its cases without a word, wherever the file is.
    if (!Object.keys(proofs).length) problems.push(`${file} exports no \`proofs\`, so it proves nothing. Write it as:\n${example}`);
    proven.add(check);
    for (const [name, proof] of Object.entries(proofs)) {
      problems.push(...faults(check, proof).map((fault) => `${file}: case ${name} ${fault}.`));
      if (cases.has(name)) problems.push(`${file}: the name ${name} is taken by ${cases.get(name).check}'s proof.`);
      cases.set(name, { ...proof, check });
    }
  }
  const unproven = [...there].filter((f) => f.startsWith(GUARDS) && /\.test\.tsx?$/.test(f) && !proven.has(f));
  problems.push(...unproven.sort().map((check) => `${check} has no broken example, so nothing shows it can fail.\n  Add ${check.replace(/\.test\.tsx?$/, PROOF)} beside it:\n${example}`));
  return { cases, problems };
}

async function run({ check, whole, from, edit, only, expect }) {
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
    // Jest by its own shim, the one `pnpm test` ends in (scripts/jest.mjs): starting pnpm cost about a second a case.
    const [command, args, cwd] = check.endsWith('.py')
      ? ['poetry', ['run', 'pytest', path.join(dir, check), '-q', '-vv', '-p', 'no:cacheprovider', ...(only ? ['-k', only] : [])], ROOT]
      : ['node_modules/.bin/jest', [check.replace('footsteps-web/', '')], path.join(dir, 'footsteps-web')];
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

const { cases, problems } = await discover();
const asked = process.argv.slice(2);
problems.push(...asked.filter((name) => !cases.has(name)).map((name) => `There is no case ${name}.`));
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
const names = asked.length ? asked : [...cases.keys()];
let unproven = 0;
/** Cases run at once, each in its own copy of the code. */
const AT_ONCE = 4;
const queue = [...names];
const work = async () => {
  for (let name = queue.shift(); name; name = queue.shift()) {
    const problem = await run(cases.get(name));
    if (problem) unproven++;
    console.log(`${problem ? 'NOT PROVEN' : 'caught    '}  ${name}: ${cases.get(name).mistake}${problem ? `\n  ${problem}` : ''}`);
  }
};
await Promise.all(Array.from({ length: AT_ONCE }, work));
console.log(`${names.length - unproven} of ${names.length} caught`);
process.exit(unproven ? 1 : 0);
