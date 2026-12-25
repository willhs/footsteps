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
