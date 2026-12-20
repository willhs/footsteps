#!/usr/bin/env node
// `pnpm test`. pnpm 10 passes a literal `--` through to the script, so
// `pnpm test -- --runInBand` reached jest as `jest -- --runInBand`: jest read every
// flag after `--` as a test-path pattern, found no tests and exited 1. Agents copied
// that spelling from old plans and got false reds and false greens (research 0068 in
// manager, ledger all-jobs ax-007). Dropping the bare `--` makes both spellings run jest.
// `jest` is pnpm's bin shim (on PATH under `pnpm test`): it sets the NODE_PATH the
// suites need, so run it rather than jest's own JS.
import { spawnSync } from "node:child_process";

const args = process.argv.slice(2).filter((a) => a !== "--");
const run = spawnSync("jest", args, { stdio: "inherit" });
if (run.error) throw run.error;
process.exit(run.status ?? 1);
