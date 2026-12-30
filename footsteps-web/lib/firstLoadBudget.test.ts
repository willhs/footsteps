/** @jest-environment node */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SCRIPT = path.join(__dirname, '../scripts/first-load-budget.mjs');

/** A built site whose page names one script of `kib` KiB that does not compress, and a legacy one of the same size. */
function site(kib: number): string {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'budget-'));
  fs.writeFileSync(path.join(out, 'app.js'), randomBytes(kib * 1024));
  fs.writeFileSync(path.join(out, 'legacy.js'), randomBytes(kib * 1024));
  fs.writeFileSync(path.join(out, 'index.html'), '<script src="/app.js" async=""></script><script src="/legacy.js" noModule=""></script>');
  return out;
}

const run = (out: string) => spawnSync(process.execPath, [SCRIPT, out], { encoding: 'utf8' });

it('passes a page whose scripts fit, not counting the legacy ones', () => {
  const result = run(site(300));
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('in 1 scripts');
});

it('fails a page over the budget and names the script', () => {
  const result = run(site(600));
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('/app.js');
});

/** The same page with `code` added to its one script. */
function siteWith(code: string): string {
  const out = site(1);
  fs.appendFileSync(path.join(out, 'app.js'), `\n${code}`);
  return out;
}

it('fails a first load that carries an on-demand layer', () => {
  const result = run(siteWith('class s extends i{static layerName="SmokeLayer"}'));
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('smoke: "SmokeLayer" is in /app.js');
});

it('does not take the code that loads a layer for the layer itself', () => {
  // What the built page holds: the hook is always there, and reads the class from the module it loads on first use.
  const result = run(siteWith('new s.SmokeLayer({id:"smoke",...d.smoke})'));
  expect(result.status).toBe(0);
});
