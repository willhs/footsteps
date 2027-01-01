/** @jest-environment node */
// Nothing is left in the web app that nothing uses (docs/guides/common-mistakes.md). Past mistake: lib/countSource.ts lost its
// last caller and stayed, kept looking alive by its own test, and agents read and copied dead code like it.
// knip (knip.config.js says what starts the code) runs twice: as is, for files, exports and dependencies nothing uses, and in
// production mode, which leaves the tests out, for files and exports only tests use. What stays anyway is listed with its
// reason in scripts/unused_exceptions.json.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const WEB = path.join(__dirname, '../..');
const LIST = 'scripts/unused_exceptions.json';
const KNIP = path.join(WEB, 'node_modules/knip/bin/knip.js');
const CODE = 'files,exports,nsExports,types,nsTypes,enumMembers';
const TIMEOUT_MS = 120_000;

type Report = { issues: ({ file: string } & Record<string, unknown>)[] };

/** `path` for a file, `path#name` for an export, a type or a dependency. */
async function knip(...args: string[]): Promise<string[]> {
  // Exit code 0 with findings, so that anything else (a broken config) throws with knip's own words.
  const { stdout } = await promisify(execFile)(process.execPath, [KNIP, '--no-progress', '--no-exit-code', '--reporter', 'json', ...args], {
    cwd: WEB,
    maxBuffer: 1 << 26,
  });
  return (JSON.parse(stdout) as Report).issues.flatMap(({ file, ...kinds }) =>
    Object.entries(kinds).flatMap(([kind, found]) => (found as { name: string }[]).map(({ name }) => (kind === 'files' ? file : `${file}#${name}`))),
  );
}

let unused: string[];
let testOnly: string[];
beforeAll(async () => {
  const [all, production] = await Promise.all([knip('--include', `${CODE},dependencies`), knip('--production', '--include', CODE)]);
  unused = all;
  testOnly = production.filter((item) => !all.includes(item));
}, TIMEOUT_MS);

const kept: string[] = (JSON.parse(fs.readFileSync(path.join(WEB, '..', LIST), 'utf8')).web as { items: string[] }[]).flatMap((k) => k.items);

it('has no file, export or dependency that nothing uses', () => {
  const found = [
    ...unused.filter((item) => !kept.includes(item)).map((item) => `  ${item}: nothing uses it`),
    ...testOnly.filter((item) => !kept.includes(item)).map((item) => `  ${item}: only tests use it`),
  ];
  if (found.length) {
    throw new Error(
      `Unused code:\n${found.join('\n')}\n` +
        'Delete it (and a test that only tests it), or drop the `export` if its own file is the only user. If something does use it ' +
        `in a way knip cannot see (a lazy-loaded module, a script, a config file) or a test needs the seam, add it to ${LIST} ` +
        'under "web" with the reason. A new script in scripts/ goes in scripts/registry.mjs.',
    );
  }
});

it('lists only what is still reported, once each, so a stale exception goes', () => {
  const reported = [...unused, ...testOnly];
  const stale = kept.filter((item, i) => !reported.includes(item) || kept.indexOf(item) !== i);
  if (stale.length) throw new Error(`Stale in ${LIST} ("web"): no longer reported, or listed twice. Delete:\n  ${stale.join('\n  ')}`);
});
