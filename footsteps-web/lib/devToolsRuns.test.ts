/** @jest-environment node */
// The tools of scripts/break.mjs, replay.mjs and speed.mjs run as commands: the exit status is what a caller reads, so a
// crash or a run that measures nothing must be 2, never 1 (a finding) or 0 (a pass). Their pure parts: devTools.test.ts.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { removeTree } from '../scripts/trees.mjs';

const WEB = path.resolve(__dirname, '..');
/** These start Node, and some start Jest again: far past Jest's 5 s on a loaded machine. */
const RUN_TIMEOUT_MS = 180_000;

const made: string[] = [];
const folder = () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'devtools-run-')));
  made.push(dir);
  return dir;
};
afterAll(() => made.forEach(removeTree));

const run = (web: string, script: string, args: string[], env: Record<string, string> = {}) => {
  const done = spawnSync(process.execPath, [path.join(web, 'scripts', script), ...args], {
    cwd: web,
    encoding: 'utf8',
    env: { ...process.env, MANAGER_JOB_CORES: '1', ...env },
    timeout: RUN_TIMEOUT_MS,
  });
  return { status: done.status, out: done.stdout, err: done.stderr };
};

/** A repository of its own holding these files and the real scripts, so a tool can be run on code made for the test. */
function repository(scripts: string[], files: Record<string, string>) {
  const repo = folder();
  const web = path.join(repo, 'footsteps-web');
  for (const [file, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(web, file)), { recursive: true });
    fs.writeFileSync(path.join(web, file), body);
  }
  fs.mkdirSync(path.join(web, 'scripts'), { recursive: true });
  for (const script of scripts) if (!files[`scripts/${script}`]) fs.copyFileSync(path.join(WEB, 'scripts', script), path.join(web, 'scripts', script));
  fs.symlinkSync(fs.realpathSync(path.join(WEB, 'node_modules')), path.join(web, 'node_modules'));
  fs.writeFileSync(path.join(repo, '.gitignore'), 'node_modules\n');
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: repo });
  git('init', '--quiet', '--initial-branch=main');
  git('add', '.');
  git('commit', '--quiet', '-m', 'first');
  return web;
}

const scriptsNamed = () => fs.readdirSync(path.join(WEB, 'scripts')).filter((f) => f.endsWith('.mjs'));

describe('break, run on TypeScript', () => {
  // Compiling drops the types and the gap and adds a header, so what Jest runs has `first` about where this has `second`:
  // choosing tests by line numbers taken from the compiled file ran only the first function's test.
  const two = `export function first(x: number): number {
  return x * 2;
}
${'\n'.repeat(8)}export function second(x: number): number {
  return x * 3;
}
`;
  const testOf = (name: string, expected: number) => `import { ${name} } from './two';\n\nit('${name} multiplies', () => {\n  expect(${name}(5)).toBe(${expected});\n});\n`;

  it(
    'runs the test of an edited function that sits below another, and still says when none notices',
    () => {
      const web = repository(scriptsNamed(), {
        ...Object.fromEntries(['jest.config.js', 'jest.setup.js', 'package.json', 'tsconfig.json'].map((f) => [f, fs.readFileSync(path.join(WEB, f), 'utf8')])),
        'app/page.tsx': 'export default () => null;\n', // Next's Jest config wants an app folder
        'lib/two.ts': two,
        'lib/first.test.ts': testOf('first', 10),
        'lib/second.test.ts': testOf('second', 15),
      });
      const edits = path.join(folder(), 'edits.json');
      fs.writeFileSync(
        edits,
        JSON.stringify([
          { name: 'times four', find: 'return x * 3;', replace: 'return x * 4;' },
          { name: 'plus nothing', find: 'return x * 2;', replace: 'return x * 2 + 0;' },
        ]),
      );
      const { status, out, err } = run(web, 'break.mjs', ['lib/two.ts', '--edits', edits]);
      expect(err).toBe('');
      expect(out).toMatch(/^caught +1\. times four/m);
      expect(out).toContain('lib/second.test.ts › second multiplies');
      expect(out).toMatch(/^NOT CAUGHT +2\. plus nothing/m);
      expect(status).toBe(1);
    },
    RUN_TIMEOUT_MS,
  );
});

describe('a crash is not a finding', () => {
  it.each([
    ['is not there', null],
    ['is not JSON', '[{ "find": '],
    ['is not a list', '{ "find": "a" }'],
  ])(
    'break exits 2 when the --edits file %s',
    (_, body) => {
      const file = path.join(folder(), 'edits.json');
      if (body !== null) fs.writeFileSync(file, body);
      const { status, err } = run(WEB, 'break.mjs', ['lib/climate.ts', '--edits', file]);
      expect(err).not.toBe('');
      expect(status).toBe(2);
    },
    RUN_TIMEOUT_MS,
  );

  it(
    'speed exits 2 when the browser will not start',
    () => {
      // A small app with one case of its own, so the run gets as far as the browser without the real data or builders.
      const web = repository(scriptsNamed(), {
        'scripts/speed-cases.mjs': `export const YEAR = 0;\nexport const CASES = [{ id: 'one', entries: ['lib/one.ts'], reads: [], shared: {}, setup: () => null, run: () => null }];\n`,
        'lib/one.ts': 'export const one = 1;\n',
        'package.json': '{}',
      });
      fs.writeFileSync(path.join(web, 'lib/one.ts'), 'export const one = 2;\n');
      const data = folder();
      fs.mkdirSync(path.join(data, 'data/tiles/grid'), { recursive: true });
      fs.writeFileSync(path.join(data, 'data/tiles/grid/humans_0.webp'), '');
      const missing = path.join(data, 'no-such-chromium');
      const { status, err } = run(web, 'speed.mjs', ['--data', data], { CHROMIUM: missing });
      expect(err).toContain(missing);
      expect(status).toBe(2);
    },
    RUN_TIMEOUT_MS,
  );
});

describe('a count that measures nothing is refused', () => {
  const calls = ['lib/climate.ts', 'seaLevelAt', '--args', 'year,lat'];

  it.each([
    ['speed.mjs', ['--pairs', '0']],
    ['speed.mjs', ['--pairs', '-1']],
    ['speed.mjs', ['--pairs', '2.5']],
    ['speed.mjs', ['--pairs', 'six']],
    ['speed.mjs', ['--seconds', '0']],
    ['speed.mjs', ['--seconds', 'ten']],
    ['break.mjs', ['lib/climate.ts', '--edit', 'a', 'b', '--timeout', '-1']],
    ['break.mjs', ['lib/climate.ts', '--edit', 'a', 'b', '--timeout', '0']],
    ['replay.mjs', [...calls, '--step', '0']],
    ['replay.mjs', [...calls, '--step', '400']],
    ['replay.mjs', [...calls, '--years', 'abc']],
    ['replay.mjs', [...calls, '--years', '1500,']],
  ])(
    '%s %j',
    (script, args) => {
      const { status, err } = run(WEB, script, args);
      expect(err).toContain(args[args.length - 2]); // the refusal names the flag
      expect(status).toBe(2);
    },
    RUN_TIMEOUT_MS,
  );
});
