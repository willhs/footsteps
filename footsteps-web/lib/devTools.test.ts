/** @jest-environment node */
// The tools for breaking, replaying and timing code (scripts/break.mjs, replay.mjs, speed.mjs): what each calls a pass,
// and that the copies they work on are never the checkout.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gather, installModules, nodeApp } from '../scripts/app-modules.mjs';
import { applyEdit, checkEdits, exitCode, judgeJest, judgePytest, linesOf, pythonImporters, pythonTests, reaching, testEnv } from '../scripts/break-lib.mjs';
import { parseArgs, places, plain, report } from '../scripts/replay-lib.mjs';
import { judge } from '../scripts/speed-lib.mjs';
import { pythonSources, removeTree, workingCopy } from '../scripts/trees.mjs';

const WEB = path.resolve(__dirname, '..');

describe('break', () => {
  const text = 'const a = 1;\nif (a) {\n  go(a);\n}\n';

  it('refuses an edit that is nowhere, is there twice, or changes nothing', () => {
    const { problems } = checkEdits(text, [
      { find: 'b = 2', replace: 'b = 3' },
      { find: '(a)', replace: '(b)' },
      { find: 'go', replace: 'go' },
    ]);
    expect(problems.map((p: string) => p.replace(/^.*?\): |^.*?\) /, ''))).toEqual([
      '"find" is in the file 0 times, and it must be there once',
      '"find" is in the file 2 times, and it must be there once',
      'changes nothing',
    ]);
  });

  it('puts the replacement in as written', () => {
    expect(applyEdit('a + b', { find: 'b', replace: "'$&'" })).toBe("a + '$&'");
  });

  it('knows which lines an edit is on', () => {
    expect(linesOf(text, 'if (a) {\n  go(a);\n')).toEqual([2, 3]);
  });

  const at = (from: number, to = from) => ({ start: { line: from }, end: { line: to } });
  const statementMap = { whole: at(1, 9), condition: at(2, 4), body: at(3), other: at(7) };
  const reaches = [
    { test: 'calls.test.ts', statementMap, hit: ['whole', 'condition'] },
    { test: 'enters.test.ts', statementMap, hit: ['whole', 'condition', 'body'] },
    { test: 'imports.test.ts', statementMap, hit: ['whole'] },
  ];

  it('runs the test files that run the edited lines', () => {
    expect(reaching(reaches, [3, 3])).toEqual(['enters.test.ts']);
    expect(reaching(reaches, [2, 2])).toEqual(['calls.test.ts', 'enters.test.ts']);
    expect(reaching(reaches, [6, 6])).toEqual(['calls.test.ts', 'enters.test.ts', 'imports.test.ts']); // inside `whole` only
    expect(reaching(reaches, [12, 12])).toBeNull(); // no statement to go by: run everything
    expect(reaching([], [3, 3])).toBeNull();
  });

  it('calls a failing test caught, a passing run not caught, and names the test', () => {
    const output = 'PASS lib/a.test.ts\nFAIL lib/climate.test.ts\n  ● sea level is about 0 today\n';
    expect(judgeJest({ status: 1, output })).toEqual({ verdict: 'caught', by: 'lib/climate.test.ts › sea level is about 0 today' });
    expect(judgeJest({ status: 0, output: '' }).verdict).toBe('NOT CAUGHT');
    expect(judgeJest({ status: 1, output: 'jest: command not found' }).verdict).toBe('no result');
    expect(judgeJest({ status: null, timedOut: true }).verdict).toBe('timed out');
    expect(judgePytest({ status: 1, output: 'FAILED footstep-generator/tests/test_a.py::test_b - x' }).by).toBe('tests/test_a.py::test_b - x');
    expect(judgePytest({ status: 5 }).verdict).toBe('no result');
  });

  it('finds the Python files that reach a module through others', () => {
    const sources = {
      'gen/glyphs/sounds.py': '',
      'gen/glyphs/scripts.py': 'from .sounds import find\n',
      'gen/tool.py': 'from glyphs import (\n    check,\n    scripts,\n)\n',
      'gen/tests/test_tool.py': 'import tool\n',
      'gen/tests/test_run.py': "subprocess.run([sys.executable, ROOT / 'tool.py'])\n",
      'gen/tests/test_other.py': 'import json  # sounds\n',
    };
    expect(pythonImporters(sources, 'gen/glyphs/sounds.py').sort()).toEqual(['gen/glyphs/scripts.py', 'gen/tests/test_run.py', 'gen/tests/test_tool.py', 'gen/tool.py']);
  });

  it('names the failing pytest test when pytest has coloured its output', () => {
    // As pytest prints it when FORCE_COLOR is set, even to 0.
    const output = '\x1b[31mFAILED\x1b[0m footstep-generator/tests/test_a.py::\x1b[1mtest_b\x1b[0m - assert 0\n';
    expect(judgePytest({ status: 1, output }).by).toBe('tests/test_a.py::test_b - assert 0');
  });

  // Python trusts its compiled copy of a module while the size and the whole second of the source are unchanged.
  it('runs Python so that an edit of the same size, in the same second, is still seen', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'devtools-py-'));
    const SAME_SECOND = new Date('2000-01-01T00:00:00Z');
    const base = { ...process.env };
    delete base.PYTHONDONTWRITEBYTECODE;
    delete base.PYTHONPYCACHEPREFIX;
    const imported = (value: number) => {
      fs.writeFileSync(path.join(dir, 'm.py'), `V = ${value}\n`);
      fs.utimesSync(path.join(dir, 'm.py'), SAME_SECOND, SAME_SECOND);
      return execFileSync('python3', ['-c', 'import m; print(m.V)'], { cwd: dir, env: testEnv(base), encoding: 'utf8' }).trim();
    };
    try {
      expect([imported(1), imported(2)]).toEqual(['1', '2']);
    } finally {
      removeTree(dir);
    }
  });

  it('exits 0 only when every edit was caught', () => {
    expect(exitCode(['caught', 'timed out'])).toBe(0);
    expect(exitCode(['caught', 'NOT CAUGHT'])).toBe(1);
    expect(exitCode(['NOT CAUGHT', 'no result'])).toBe(2);
  });
});

describe('the throwaway copy', () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'devtools-repo-'));
  const identity = ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false'];
  const git = (...args: string[]) => execFileSync('git', [...identity, ...args], { cwd: repo, encoding: 'utf8' });
  const write = (file: string, body: string) => fs.writeFileSync(path.join(repo, file), body);
  let copy = '';

  beforeAll(() => {
    git('init', '--quiet');
    write('.gitignore', 'ignored.txt\n');
    write('kept.txt', 'committed');
    write('gone.txt', 'committed');
    write('pkg.py', '');
    write('lonely.py', '');
    fs.mkdirSync(path.join(repo, 'tests'));
    write('tests/test_old.py', 'import json\n');
    git('add', '.');
    git('commit', '--quiet', '-m', 'first');
    write('tests/test_new.py', 'import pkg\n');
    write('kept.txt', 'edited, not committed');
    write('new.txt', 'new');
    write('ignored.txt', 'ignored');
    fs.rmSync(path.join(repo, 'gone.txt'));
    copy = workingCopy(repo);
  });
  afterAll(() => [repo, copy].forEach(removeTree));

  const read = (file: string) => fs.readFileSync(path.join(copy, file), 'utf8');

  it('holds the checkout as it is now, with its history, without what git ignores', () => {
    expect([read('kept.txt'), read('new.txt')]).toEqual(['edited, not committed', 'new']);
    expect(['gone.txt', 'ignored.txt'].filter((f) => fs.existsSync(path.join(copy, f)))).toEqual([]);
    expect(execFileSync('git', ['show', 'HEAD:gone.txt'], { cwd: copy, encoding: 'utf8' })).toBe('committed');
  });

  it('can be written without the checkout changing', () => {
    fs.writeFileSync(path.join(copy, 'kept.txt'), 'broken on purpose');
    expect(fs.readFileSync(path.join(repo, 'kept.txt'), 'utf8')).toBe('edited, not committed');
  });

  it('judges a Python edit with the pytest files not committed yet too', () => {
    const sources = pythonSources(copy);
    expect(pythonTests(sources, 'pkg.py', 'tests')).toEqual({ tests: ['tests/test_new.py'], seen: true });
    expect(pythonTests(sources, 'lonely.py', 'tests')).toEqual({ tests: ['tests/test_new.py', 'tests/test_old.py'], seen: false });
  });
});

describe('replay', () => {
  it('asks the same places in the same order: years, then south to north, then west to east', () => {
    const list = places(['lon', 'year', 'lat'], { years: [1, 2], step: 90 });
    expect(list).toHaveLength(2 * 2 * 4);
    expect(list.slice(0, 2)).toEqual([
      { year: 1, lat: -45, lon: -135 },
      { year: 1, lat: -45, lon: -45 },
    ]);
    expect(places([], { years: [1], step: 90 })).toEqual([{}]);
  });

  it('fills a call from the place and from constants', () => {
    const { over, fill } = parseArgs('lon,lat,"farmer",{"a":1,"b":2},year');
    expect(over).toEqual(['lon', 'lat', 'year']);
    expect(fill({ year: -3000, lat: 25, lon: 30 })).toEqual([30, 25, 'farmer', { a: 1, b: 2 }, -3000]);
  });

  it('reads a Map or a Set the same whatever order it was filled in', () => {
    expect(plain(new Map([['b', 2], ['a', 1]]))).toEqual(plain(new Map([['a', 1], ['b', 2]])));
    expect(plain({ b: new Set([2, 1]), a: NaN })).toEqual({ a: 'NaN', b: { '[Set]': [1, 2] } });
    expect(plain(1.23456, 3)).toBe(1.23);
  });

  it('keeps a comma inside a string or a nested list in its argument', () => {
    expect(parseArgs('"a,b",[1,[2,3]],{"c":[4],"d":"]"},year').fill({ year: 5 })).toEqual(['a,b', [1, [2, 3]], { c: [4], d: ']' }, 5]);
    expect(() => parseArgs('year,farmer')).toThrow('neither');
  });

  it.each([
    ['two dates', new Date(0), new Date(1)],
    ['two buffers', new Uint8Array([1]).buffer, new Uint8Array([2]).buffer],
    ['a member held twice and once', new Set([{ a: 1 }, { a: 1 }]), new Set([{ a: 1 }])],
  ])('tells apart %s', (_, before, now) => {
    expect(report([{}], [plain(before)], [plain(now)], 1).differ).toBe(1);
  });

  it('says what a Set gained and lost, not which position changed', () => {
    const { lines } = report([{}], [{ had: new Set(['crops', 'goat']) }].map((v) => plain(v)), [{ had: new Set(['crops', 'goat-hair']) }].map((v) => plain(v)), 1);
    expect(lines[2]).toBe('  the one call: before ["goat"] | now ["goat-hair"]   (at .had[Set])');
  });

  it('counts the calls that differ and shows where each first parts', () => {
    const asked = [{ year: 0 }, { year: 1 }, { year: 2 }];
    const { lines, differ } = report(asked, [{ a: [1, 2] }, { a: [1, 2] }, 5], [{ a: [1, 2] }, { a: [1, 3] }, { '[threw]': 'no' }], 1);
    expect(differ).toBe(2);
    expect(lines).toEqual([
      '3 calls: 1 same, 2 differ (threw: 0 before, 1 now)',
      'first 1 differences:',
      '  year 1: before 2 | now 3   (at .a[1])',
      'by year (2 of them differ): 1: 1, 2: 1',
    ]);
  });
});

describe('speed', () => {
  const pairs = (...now: number[]) => now.map((ms) => ({ before: [99, 100, 101], now: [ms - 1, ms, ms + 1] }));

  it.each([
    ['every pair slower by a real amount', pairs(120, 118, 125, 122, 119, 121), 'slower'],
    ['every pair faster by a real amount', pairs(80, 82, 79, 81, 78, 80), 'faster'],
    ['one pair pointing the other way', pairs(120, 118, 125, 122, 119, 98), 'no clear difference'],
    ['steady but tiny', pairs(102, 102, 102, 102, 102, 102), 'no clear difference'],
    ['too few pairs to tell', pairs(150, 150, 150), 'no clear difference'],
  ])('%s', (_, given, verdict) => {
    expect(judge(given).verdict).toBe(verdict);
  });

  it('states the change and how far the pairs spread', () => {
    const { change, from, to } = judge(pairs(110, 120, 130, 120, 120, 120));
    expect([change, from, to].map((x) => Math.round(x * 100))).toEqual([20, 10, 30]);
  });
});

describe('the app’s TypeScript outside Next', () => {
  it('runs in Node, and as gathered for a page, from the same copy', () => {
    const inNode = nodeApp(WEB)('lib/climate.ts').seaLevelLabel(-18975);
    const holder = globalThis as unknown as { window?: { __load: (id: string) => { seaLevelLabel: (y: number) => string } } };
    holder.window = {} as NonNullable<typeof holder.window>;
    try {
      installModules(gather(WEB, ['lib/climate.ts']));
      expect(holder.window.__load('lib/climate.ts').seaLevelLabel(-18975)).toBe(inNode);
    } finally {
      delete holder.window;
    }
    expect(inNode).toMatch(/^sea −1\d\d m$/);
  });
});
