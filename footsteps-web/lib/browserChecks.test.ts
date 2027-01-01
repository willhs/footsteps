/** @jest-environment node */
// Pins which changed files call for which browser checks (scripts/registry.mjs, docs/ops/browser-checks.md), and that the list
// stays true: every script is described, and every path it claims to cover still exists.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { CHECKS, FILES, LIBRARIES, SCRIPTS, SEEN, SHARED, UNSEEN, checkFile, fromWeb, matches, select } from '../scripts/registry.mjs';

const WEB = path.resolve(__dirname, '..');
const scriptNames = (folder: string) =>
  fs
    .readdirSync(path.join(WEB, folder))
    .filter((f) => f.endsWith('.mjs'))
    .map((f) => f.replace(/\.mjs$/, ''))
    .sort();
const ids = (files: string[]) => select(files).checks.map((c: { id: string }) => c.id);
const byHand = (files: string[]) => select(files).scripts.map((s: { id: string }) => s.id);
const web = (file: string) => `footsteps-web/${file}`;

describe('which paths pick which checks', () => {
  it.each([
    ['components/footsteps/layers/households.ts', ['households']],
    ['lib/food.ts', ['food']],
    ['lib/demTiles.ts', ['close-up-visits', 'terrain']],
    ['lib/loadOnce.ts', ['fetch-cache']],
    ['lib/phoneSheet.ts', ['phone-layout']],
    ['components/footsteps/overlays/PersonPanel.tsx', ['ages', 'their-group']],
    ['components/footsteps/layers/settlementLayout.ts', ['settlements']],
    ['lib/flagRegistry.js', ['flags']],
    ['lib/scriptFonts.ts', ['script-sheet']],
    ['components/footsteps/layers/close3d/treeFeature.ts', ['close-up-visits']],
  ])('%s', (file, expected) => {
    expect(ids([web(file)])).toEqual(expected);
  });

  it('adds up over several files, each check once, in the order of the list', () => {
    expect(ids([web('lib/food.ts'), web('lib/hoverCard.ts'), web('components/footsteps/layers/households.ts')])).toEqual([
      'households',
      'food',
      'language-expansions',
      'languages',
    ]);
  });

  it('runs a check whose own file changed', () => {
    for (const check of CHECKS) expect(ids([web(checkFile(check))])).toContain(check.id);
  });

  it.each(SHARED as string[])('runs every check when %s changes', (file) => {
    expect(ids([web(file)])).toEqual(CHECKS.map((c: { id: string }) => c.id));
  });

  it('reaches outside the web app for what the browser reads', () => {
    expect(ids(['footstep-generator/grid_image.py'])).toEqual(['webp-decode']);
    expect(ids(['deploy/budgie/api/day_api.py'])).toEqual(['languages']);
    expect(ids(['footstep-generator/food/export_web.py'])).toEqual(['food']);
  });

  it('asks for nothing for tests, documents and Python that makes nothing a check reads', () => {
    const files = [web('lib/food.test.ts'), web('components/footsteps/__snapshots__/x.snap'), 'docs/ops/food.md', web('AGENTS.md'), 'footstep-generator/anthropology/build.py'];
    expect(select(files)).toEqual({ checks: [], scripts: [], uncovered: [] });
  });

  it('says which changed files no check covers, so nobody has to guess', () => {
    expect(select([web('lib/rng.ts'), web('lib/food.ts')]).uncovered).toEqual([web('lib/rng.ts')]);
  });

  it('names the pictures and measurements apart from the checks', () => {
    expect(byHand([web('lib/iceSheets.ts')])).toEqual(['visual', 'ice-shots']);
    expect(byHand([web('components/footsteps/hooks/useTerrainLayers.ts')])).toEqual(['visual', 'smoothness', 'map-layers', 'terrain-bench']);
  });
});

describe('the list is the scripts', () => {
  it('has a check for every file in scripts/checks, and a file for every check', () => {
    expect(scriptNames('scripts/checks').filter((n) => n !== 'context')).toEqual(CHECKS.map((c: { id: string }) => c.id).sort());
  });

  it('describes every script in scripts/, or lists it as a library', () => {
    const described = SCRIPTS.map((s: { id: string }) => (FILES as Record<string, string>)[s.id]?.replace('.mjs', '') ?? s.id);
    expect(scriptNames('scripts')).toEqual([...described, ...LIBRARIES].sort());
  });

  it('gives each a one-line description, and each script how to run it', () => {
    for (const entry of [...CHECKS, ...SCRIPTS]) expect(entry.about).toMatch(/^\S.{10,}[^\n]$/);
    for (const script of SCRIPTS) expect(script.run).toBeTruthy();
    for (const check of CHECKS) for (const need of check.needs) expect(['site', 'build', 'data', 'gpu', 'api']).toContain(need);
  });

  it('covers only paths that exist: a renamed file must be renamed here too', () => {
    const tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: path.dirname(WEB), encoding: 'utf8', maxBuffer: 1 << 26 })
      .split('\n')
      .filter((f) => f && fs.existsSync(path.join(path.dirname(WEB), f)))
      .map(fromWeb)
      .filter((f) => !matches(f, UNSEEN));
    const patterns = [...new Set([...CHECKS.flatMap((c: { covers: string[] }) => c.covers), ...SCRIPTS.flatMap((s: { covers: string[] }) => s.covers), ...SHARED, ...SEEN])];
    expect(patterns.filter((p) => !tracked.some((f) => matches(f, [p as string])))).toEqual([]);
  });
});

describe('the command', () => {
  const command = (...args: string[]) => spawnSync('node', ['scripts/check-browser.mjs', ...args], { cwd: WEB, encoding: 'utf8' });

  it('--list prints what applies and runs nothing, from either folder’s paths', () => {
    for (const file of ['lib/food.ts', 'footsteps-web/lib/food.ts']) {
      const { stdout, status } = command('--list', file);
      expect(status).toBe(0);
      expect(stdout).toMatch(/Checks that apply\n {2}food /);
      expect(stdout).not.toMatch(/== |passed/);
    }
  });

  it('refuses a check run on its own, so it cannot pass by doing nothing', () => {
    const { status, stderr } = spawnSync('node', ['scripts/checks/food.mjs'], { cwd: WEB, encoding: 'utf8' });
    expect(status).not.toBe(0);
    expect(stderr).toMatch(/pnpm check:browser/);
  });
});
