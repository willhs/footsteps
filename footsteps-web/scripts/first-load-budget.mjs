// The JavaScript every first visit downloads before anything draws: the scripts the built page names, gzipped, against a
// budget, and none of the on-demand features' code. CI runs it after `pnpm build`, so what was split out of the first load does
// not creep back (docs/ops/first-load.md).
//
//   node scripts/first-load-budget.mjs [out-folder]
//
// Over budget: load the new code on first use (lib/lazyModule.ts), or `BUNDLE_REPORT=file.json pnpm build` to see what grew.
// Raise the budget only for code the first view needs, and say what in the commit.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { SWEEP } from './first-load-markers.mjs';

/** 485 KiB on 2026-12-25 (Next 15, gzip), plus about 2 % so an ordinary change does not trip it. */
const BUDGET_KIB = 495;
const KIB = 1024;

const out = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'out'));
const html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
/** `noModule` scripts are for browsers without ES modules, which do not run the app. */
const scripts = [...html.matchAll(/<script\b[^>]*>/g)]
  .map(([tag]) => ({ src: tag.match(/\ssrc="([^"]+)"/)?.[1], legacy: /\snomodule\b/i.test(tag) }))
  .filter(({ src, legacy }) => src && !legacy)
  .map(({ src }) => {
    const code = fs.readFileSync(path.join(out, src.split('?')[0]));
    return { src, code: code.toString('utf8'), bytes: zlib.gzipSync(code).length };
  });
if (!scripts.length) throw new Error(`No scripts in ${out}/index.html: the check no longer reads the page`);

const total = scripts.reduce((sum, s) => sum + s.bytes, 0);
const size = `${(total / KIB).toFixed(1)} KiB gzipped in ${scripts.length} scripts (budget ${BUDGET_KIB} KiB)`;
if (total > BUDGET_KIB * KIB) {
  for (const s of scripts.sort((a, b) => b.bytes - a.bytes)) console.error(`  ${(s.bytes / KIB).toFixed(1).padStart(7)} KiB  ${s.src}`);
  console.error(`FAIL first-load JavaScript: ${size}. See scripts/first-load-budget.mjs.`);
  process.exit(1);
}
const eager = SWEEP.flatMap(({ id, marker }) => scripts.filter((s) => s.code.includes(marker)).map((s) => `  ${id}: ${marker} is in ${s.src}`));
if (eager.length) {
  console.error(eager.join('\n'));
  console.error('FAIL on-demand code in the first load (or a marker that no longer marks only its feature: scripts/first-load-markers.mjs).');
  process.exit(1);
}
console.log(`ok first-load JavaScript: ${size}`);
