#!/usr/bin/env node
// Break the code on purpose and see whether a test notices (docs/ops/browser-checks.md "Break, replay, time").
//
//   node scripts/break.mjs lib/climate.ts --edit 'text there now' 'the same with a mistake in' [--edit ...]
//   node scripts/break.mjs lib/climate.ts --edits edits.json        [{ "name", "find", "replace" }, ...]
//     --tests FILE ...   run these test files instead of the ones that import the file (a check that reads source as text)
//     --timeout SECONDS  for one edit's tests (default: three times the unbroken run, at least 60)
//
// Every edit goes into a throwaway copy of the checkout (scripts/trees.mjs), so the file here is never written, however the
// run ends. It still has to be committed: the answer is then about code that can be named.
// TypeScript and JavaScript are tested by the Jest files that import them, directly or not: the unbroken run notes which
// lines each one runs, and an edit is tried on those that run it, the ones importing the file first. Python is tested by
// every pytest file that imports or names the module, directly or through other modules, whichever lines it runs; when
// none does, by every pytest file (minutes).
// Exit 0: every edit caught. 1: one was not. 2: nothing could be judged.
import { spawn, execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { resolveApp } from './app-modules.mjs';
import { VERDICTS, applyEdit, checkEdits, exitCode, judgeJest, judgePytest, linesOf, pythonImporters, reaching } from './break-lib.mjs';
import { git, onStop, removeTree, workingCopy } from './trees.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const WEB = 'footsteps-web';
const PY_TESTS = 'footstep-generator/tests';
const WORKERS = Number(process.env.MANAGER_JOB_CORES) || Math.max(1, Math.min(4, os.availableParallelism() - 1));
const MIN_TIMEOUT_S = 60;

const stop = (message) => {
  console.error(message);
  process.exit(2);
};

// ---- arguments ---------------------------------------------------------------------------------------------------------
const argv = process.argv.slice(2).filter((a) => a !== '--');
const asked = [];
const named = [];
let target = null;
let limit = 0;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--edit') asked.push({ find: argv[++i], replace: argv[++i] });
  else if (argv[i] === '--edits') asked.push(...JSON.parse(fs.readFileSync(argv[++i], 'utf8')));
  else if (argv[i] === '--timeout') limit = Number(argv[++i]);
  else if (argv[i] === '--tests') while (argv[i + 1] && !argv[i + 1].startsWith('--')) named.push(argv[++i]);
  else if (argv[i].startsWith('--') || target) stop(`Unknown argument ${argv[i]} (see the top of scripts/break.mjs)`);
  else target = argv[i];
}
if (!target) stop('Usage: node scripts/break.mjs <file> --edit FIND REPLACE (see the top of scripts/break.mjs)');

/** A path written from here, from the repository root or from footsteps-web/, as a repository path. */
const repoPath = (arg) => {
  const found = [path.resolve(arg), path.join(REPO, arg), path.join(REPO, WEB, arg)].find((f) => fs.existsSync(f));
  if (!found) stop(`There is no file ${arg}`);
  return path.relative(REPO, fs.realpathSync(found)).split(path.sep).join('/');
};

const file = repoPath(target);
if (!git(REPO, 'ls-files', '--', file).trim()) stop(`${file} is not in git: commit it first.`);
if (git(REPO, 'status', '--porcelain', '--', file).trim()) stop(`${file} has uncommitted changes: commit them first.`);

const text = fs.readFileSync(path.join(REPO, file), 'utf8');
const { edits, problems } = checkEdits(text, asked);
if (problems.length) stop(problems.join('\n'));

const python = file.endsWith('.py');
if (!python && !file.startsWith(`${WEB}/`)) stop(`${file}: only footsteps-web/ and Python files have tests this can run.`);

/** The interpreter of this checkout's environment, run from inside the copy. */
function interpreter() {
  const here = path.join(REPO, '.venv/bin/python');
  if (fs.existsSync(here)) return here;
  return path.join(execFileSync('poetry', ['env', 'info', '-p'], { cwd: REPO, encoding: 'utf8' }).trim(), 'bin/python');
}
const PYTHON = python ? interpreter() : null;

/** An edit that does not parse would fail every test and prove nothing. */
function parses(source) {
  if (python) return spawnSync(PYTHON, ['-c', 'import ast, sys; ast.parse(sys.stdin.read())'], { input: source }).status === 0;
  if (file.endsWith('.json')) {
    try {
      JSON.parse(source);
      return true;
    } catch {
      return false;
    }
  }
  if (!/\.[cm]?[jt]sx?$/.test(file)) return true;
  return !ts.transpileModule(source, { fileName: file, reportDiagnostics: true, compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, allowJs: true } }).diagnostics.length;
}
const unparsed = edits.filter((edit) => !parses(applyEdit(text, edit)));
if (unparsed.length) stop(unparsed.map((e) => `${e.name}: the file does not parse with this edit in, so a failing test would prove nothing`).join('\n'));

// ---- the copy ----------------------------------------------------------------------------------------------------------
let child = null;
let copy = null;
/** The tests run in their own process group, so this takes Jest's workers with it. */
const killTests = () => {
  if (!child) return;
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch {
    // Already gone.
  }
};
onStop(() => {
  killTests();
  if (copy) removeTree(copy);
});
copy = workingCopy(REPO);
const webCopy = path.join(copy, WEB);
const inCopy = (f) => path.join(copy, f);
const hits = path.join(copy, '.break-hits');

// The copy's Jest config, with one more setup file: after a test file, note which statements of the target it ran.
const CONFIG = 'jest.break.config.js';
if (!python) {
  fs.mkdirSync(hits);
  fs.writeFileSync(path.join(webCopy, CONFIG), `const base = require('./jest.config.js');
module.exports = async () => {
  const config = await base();
  return { ...config, setupFilesAfterEnv: [...config.setupFilesAfterEnv, '<rootDir>/.break-reach.js'] };
};
`);
  fs.writeFileSync(path.join(webCopy, '.break-reach.js'), `afterAll(() => {
  const file = globalThis.__coverage__?.[${JSON.stringify(inCopy(file))}];
  if (!file) return;
  const reach = { test: expect.getState().testPath, statementMap: file.statementMap, hit: Object.keys(file.s).filter((id) => file.s[id]) };
  require('node:fs').writeFileSync(${JSON.stringify(hits)} + '/' + require('node:crypto').randomUUID(), JSON.stringify(reach));
});
`);
}

function run(command, args, cwd, timeoutS) {
  return new Promise((done) => {
    let output = '';
    let timedOut = false;
    child = spawn(command, args, { cwd, detached: true, env: { ...process.env, FORCE_COLOR: '0' } });
    const keep = (chunk) => (output = `${output}${chunk}`.slice(-200_000));
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    const timer = timeoutS && setTimeout(() => {
      timedOut = true;
      killTests();
    }, timeoutS * 1000);
    child.on('close', (status) => {
      clearTimeout(timer);
      child = null;
      done({ status, timedOut, output });
    });
  });
}

const jest = 'node_modules/.bin/jest';

async function testFiles() {
  if (named.length) return named.map((t) => repoPath(t));
  if (python) {
    const tracked = git(copy, 'ls-files', '-z', '--', '*.py').split('\0').filter((f) => f && fs.existsSync(inCopy(f)));
    const sources = Object.fromEntries(tracked.map((f) => [f, fs.readFileSync(inCopy(f), 'utf8')]));
    const isTest = (f) => f.startsWith(`${PY_TESTS}/test_`);
    const reaching = pythonImporters(sources, file).filter(isTest);
    // Nothing loads it that can be seen, so nothing can be ruled out: every test file judges it.
    return reaching.length ? reaching : tracked.filter(isTest);
  }
  const listed = await run(jest, ['--listTests', '--findRelatedTests', inCopy(file)], webCopy);
  return listed.output.split('\n').filter((line) => line.startsWith(copy)).map((line) => path.relative(copy, line));
}

/** `tests` are repository paths. `stopEarly` ends at the first failure; `extra` are Jest's own arguments. */
async function testRun(tests, { timeoutS, stopEarly = true, extra = [] } = {}) {
  if (python) {
    const early = stopEarly ? ['-x'] : [];
    const result = await run(PYTHON, ['-m', 'pytest', '-q', ...early, '-p', 'no:cacheprovider', '-rfE', ...tests.map(inCopy)], copy, timeoutS);
    return { ...result, judged: judgePytest(result) };
  }
  const bail = stopEarly ? ['--bail'] : [];
  const args = ['--ci', `--config=${CONFIG}`, `--maxWorkers=${WORKERS}`, ...bail, ...extra, '--runTestsByPath', ...tests.map(inCopy)];
  const result = await run(jest, args, webCopy, timeoutS);
  return { ...result, judged: judgeJest(result) };
}

/** Whether a test file imports the target itself, not only something that does. */
const importsTarget = (test) =>
  [...fs.readFileSync(inCopy(test), 'utf8').matchAll(/(?:from\s+|import\(|require\()\s*['"]([^'"]+)['"]/g)].some(
    ([, request]) => resolveApp(webCopy, request, inCopy(test)) === inCopy(file),
  );

/** The test files worth running for one edit, in the order to try them: each group runs only if the last let it through. */
function groupsFor(edit, tests, reaches) {
  if (python || named.length) return [tests];
  const found = reaching(reaches, linesOf(text, edit.find));
  const chosen = found ? found.map((test) => path.relative(copy, test)) : tests;
  const near = chosen.filter(importsTarget);
  return [near, chosen.filter((test) => !near.includes(test))].filter((group) => group.length);
}

const seconds = (since) => `${((Date.now() - since) / 1000).toFixed(1)} s`;

const tests = await testFiles();
if (!tests.length) stop(`No test imports ${file}, so none was run and no edit is judged. --tests FILE names a test that reads it another way.`);
let started = Date.now();
const noting = python || named.length ? [] : ['--coverage', `--collectCoverageFrom=${file.slice(WEB.length + 1)}`, '--coverageReporters=none'];
const unbroken = await testRun(tests, { stopEarly: false, extra: noting });
if (unbroken.status !== 0) {
  stop(`${tests.length} test files cover ${file}, and they fail with nothing edited, so they cannot judge an edit:\n${unbroken.output.slice(-4000)}`);
}
const timeoutS = limit || Math.max(MIN_TIMEOUT_S, Math.ceil((3 * (Date.now() - started)) / 1000));
console.log(`${file}: ${tests.length} test file(s) cover it, and pass with nothing edited (${seconds(started)}).`);
const reaches = python ? [] : fs.readdirSync(hits).map((f) => JSON.parse(fs.readFileSync(path.join(hits, f), 'utf8')));

const verdicts = [];
for (const [i, edit] of edits.entries()) {
  started = Date.now();
  const groups = groupsFor(edit, tests, reaches);
  fs.writeFileSync(inCopy(file), applyEdit(text, edit));
  let judged = { verdict: VERDICTS.missed, by: groups.length ? '' : 'no test runs this line' };
  for (const group of groups) {
    judged = (await testRun(group, { timeoutS })).judged;
    if (judged.verdict !== VERDICTS.missed) break;
  }
  fs.writeFileSync(inCopy(file), text);
  verdicts.push(judged.verdict);
  const ran = `${groups.flat().length} test file(s), ${seconds(started)}`;
  console.log(`${judged.verdict.padEnd(11)} ${String(i + 1).padStart(2)}. ${edit.name}  (${ran})${judged.by ? `\n${' '.repeat(16)}${judged.by}` : ''}`);
}
const count = (v) => verdicts.filter((x) => x === v).length;
console.log(Object.values(VERDICTS).filter(count).map((v) => `${count(v)} ${v}`).join(', '));
process.exit(exitCode(verdicts));
