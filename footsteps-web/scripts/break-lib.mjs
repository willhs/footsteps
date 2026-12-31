// The pure parts of scripts/break.mjs, pinned by lib/devTools.test.ts. No files, no processes.
//
// The data shape:
//   Edit    = { name, find, replace }           `find` is in the file exactly once, so an edit means one thing
//   Run     = { status, timedOut, output }      one test run: exit status and what it printed
//   Reach   = { test, statementMap, hit }       the statements of the file one test file runs (Istanbul's coverage)
//   Verdict = { verdict: 'caught' | 'NOT CAUGHT' | 'timed out' | 'no result', by }
import { stripVTControlCharacters } from 'node:util';

export const VERDICTS = { caught: 'caught', missed: 'NOT CAUGHT', slow: 'timed out', broken: 'no result' };

const short = (text) => {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > 50 ? `${line.slice(0, 47)}...` : line;
};

/** The edits as asked for, named, and what is wrong with them for this text. Any problem stops the whole run. */
export function checkEdits(text, asked) {
  const problems = [];
  if (!Array.isArray(asked) || !asked.length) return { edits: [], problems: ['there is no edit: give --edit FIND REPLACE, or --edits FILE'] };
  const edits = asked.map((edit, i) => {
    const name = edit?.name ?? `${short(String(edit?.find))} → ${short(String(edit?.replace))}`;
    const which = `edit ${i + 1} (${name})`;
    if (typeof edit?.find !== 'string' || !edit.find || typeof edit.replace !== 'string') problems.push(`${which} needs a "find" and a "replace" string`);
    else if (edit.find === edit.replace) problems.push(`${which} changes nothing`);
    else {
      const times = text.split(edit.find).length - 1;
      if (times !== 1) problems.push(`${which}: "find" is in the file ${times} times, and it must be there once`);
    }
    return { name, find: edit?.find, replace: edit?.replace };
  });
  return { edits, problems };
}

/** The text with the edit made. A function, so `$&` and the like in the replacement stay as written. */
export const applyEdit = (text, { find, replace }) => text.replace(find, () => replace);

/** The first and last line `find` is on, from 1. */
export function linesOf(text, find) {
  const first = text.slice(0, text.indexOf(find)).split('\n').length;
  return [first, first + find.replace(/\n$/, '').split('\n').length - 1];
}

/**
 * The test files that run the edited lines, or null when coverage cannot say (a type, a signature), and all must run. A
 * statement counts when it starts or ends on those lines; with none, the smallest statement around them does.
 */
export function reaching(reaches, [first, last]) {
  if (!reaches.length) return null;
  const statements = Object.entries(reaches[0].statementMap);
  const on = (line) => line >= first && line <= last;
  let ids = statements.filter(([, s]) => on(s.start.line) || on(s.end.line)).map(([id]) => id);
  if (!ids.length) {
    const around = statements.filter(([, s]) => s.start.line < first && s.end.line > last);
    around.sort(([, a], [, b]) => a.end.line - a.start.line - (b.end.line - b.start.line));
    ids = around.slice(0, 1).map(([id]) => id);
  }
  if (!ids.length) return null;
  return reaches.filter((r) => ids.some((id) => r.hit.includes(id))).map((r) => r.test);
}

/**
 * The names a Python file may load another file by: every word of its import statements, a name given to `import_module`
 * and the like, and a script it quotes (`'x.py'`). More than it really imports, which only means more tests run.
 */
function pythonNames(source) {
  const joined = source.replace(/\\\n/g, ' ');
  const imports = joined.match(/^[ \t]*(?:from[ \t]+[\w.]+[ \t]+import[ \t]*(?:\([^)]*\)|[^\n]*)|import[ \t][^\n]*)/gm) ?? [];
  const words = imports.flatMap((line) => line.replace(/#.*$/gm, '').match(/\w+/g) ?? []);
  const scripts = [...joined.matchAll(/(\w+)\.py['"]/g)].map(([, name]) => name);
  const called = [...joined.matchAll(/(?:import_module|__import__|importorskip)\(\s*['"]([\w.]+)['"]/g)].flatMap(([, name]) => name.split('.'));
  return new Set([...words, ...scripts, ...called]);
}

/** The name a Python file is imported by: a package's `__init__.py` goes by its folder. */
const moduleName = (file) => {
  const parts = file.replace(/\.py$/, '').split('/');
  return parts.at(-1) === '__init__' ? (parts.at(-2) ?? '__init__') : parts.at(-1);
};

/** The files of `sources` ({ path: text }) that load `target`, directly or through others of them. */
export function pythonImporters(sources, target) {
  const uses = Object.entries(sources).map(([file, source]) => [file, pythonNames(source)]);
  const found = new Set([target]);
  for (const reached of found) {
    const name = moduleName(reached);
    for (const [file, names] of uses) if (names.has(name)) found.add(file);
  }
  found.delete(target);
  return [...found];
}

/**
 * The pytest files in `dir` that judge an edit to `target`: those that load it, or, when none can be seen to, every one,
 * since nothing can then be ruled out. `seen` says which.
 */
export function pythonTests(sources, target, dir) {
  const isTest = (file) => file.startsWith(`${dir}/test_`);
  const loading = pythonImporters(sources, target).filter(isTest);
  const tests = loading.length ? loading : Object.keys(sources).filter(isTest);
  return { tests: tests.sort(), seen: loading.length > 0 };
}

/**
 * The environment a test run gets. No colour from Jest, which would hide the failing test's name (pytest reads the same
 * variable as "colour on": `judgePytest` takes it out). No compiled Python kept: an edit of the same size made within a
 * second of the last run would be read from the old copy, and reported as not caught.
 */
export const testEnv = (base) => ({ ...base, FORCE_COLOR: '0', PYTHONDONTWRITEBYTECODE: '1' });

/** What a Jest run says about an edit. A test file that no longer loads counts: the edit was noticed (it is parsed first). */
export function judgeJest({ status, timedOut = false, output = '' }) {
  if (timedOut) return { verdict: VERDICTS.slow, by: 'the tests did not finish' };
  if (status === 0) return { verdict: VERDICTS.missed, by: '' };
  const failed = /^\s*FAIL (\S+)/m.exec(output)?.[1];
  if (!failed) return { verdict: VERDICTS.broken, by: `jest exited ${status} and named no failing test` };
  const test = /^\s*● (.+)$/m.exec(output.slice(output.indexOf(`FAIL ${failed}`)))?.[1].trim();
  return { verdict: VERDICTS.caught, by: test ? `${failed} › ${test}` : failed };
}

/** pytest's exit statuses: 1 a test failed, 2 a module did not import. */
export function judgePytest({ status, timedOut = false, output = '' }) {
  if (timedOut) return { verdict: VERDICTS.slow, by: 'the tests did not finish' };
  if (status === 0) return { verdict: VERDICTS.missed, by: '' };
  if (status !== 1 && status !== 2) return { verdict: VERDICTS.broken, by: `pytest exited ${status}` };
  const failed = /^(?:FAILED|ERROR) (.*)$/m.exec(stripVTControlCharacters(output))?.[1];
  return { verdict: VERDICTS.caught, by: failed?.replace(/^.*?footstep-generator\//, '') ?? '' };
}

/** 0 every edit caught, 1 one was not, 2 one could not be judged. */
export function exitCode(verdicts) {
  if (verdicts.includes(VERDICTS.broken)) return 2;
  return verdicts.includes(VERDICTS.missed) ? 1 : 0;
}
