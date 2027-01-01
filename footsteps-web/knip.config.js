// What starts the code, for knip (lib/guards/unusedCode.test.ts runs it). Next, Jest, Playwright, PostCSS and package.json
// scripts are read by knip's own plugins; this adds what they cannot see. An entry ending `!` is also one in production mode,
// which leaves the tests out, so code that only its own test calls shows up.
import { readFileSync } from 'node:fs';
import { CHECKS, FILES, SCRIPTS, checkFile } from './scripts/registry.mjs';

const { scripts: commands } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
// knip counts these in its default mode only.
const fromPackage = Object.values(commands).flatMap((command) => command.match(/scripts\/[\w-]+\.mjs/g) ?? []);

export default {
  // An export its own file uses is not dead code.
  ignoreExportsUsedInFile: true,
  entry: [
    // Run by hand or by check-browser.mjs. The registry lists every script (lib/browserChecks.test.ts), so one that is
    // neither there nor imported is reported.
    ...CHECKS.map((check) => `${checkFile(check)}!`),
    ...SCRIPTS.map((script) => `scripts/${FILES[script.id] ?? `${script.id}.mjs`}!`),
    ...fromPackage.map((file) => `${file}!`),
    // scripts/prove-guards.mjs finds these by name.
    '**/*.proof.mjs',
    // next.config.js names these with path.resolve.
    'lib/shims/*.cjs!',
  ],
  // `!` at the end: left out in production mode only.
  project: ['**/*.{js,jsx,ts,tsx,mjs,cjs}!', '!**/*.testkit.ts!', '!**/*.proof.mjs!'],
};
