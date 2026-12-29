// What check-browser.mjs hands the one check it is running. A check is a module whose body is the check: the runner sets this
// and imports it, and a throw is a failure. Run on its own, it says so instead of passing.
//
//   { browser, newPage(options) -> { context, page, errors, net, close }, base, web, site, dataRoot, api, out, args, NotRun }
let current = null;

export function provide(run) {
  current = run;
}

export function context() {
  if (!current) throw new Error('A check is run by the one command: pnpm check:browser --only <id> (docs/ops/browser-checks.md)');
  return current;
}
