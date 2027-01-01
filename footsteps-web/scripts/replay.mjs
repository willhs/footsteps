#!/usr/bin/env node
// Old against new: the same calls on main's code and on this checkout's, and where the answers part
// (docs/ops/browser-checks.md "Break, replay, time").
//
//   node scripts/replay.mjs lib/climate.ts seaLevelAt --args year
//   node scripts/replay.mjs lib/clothing.ts clothing --args year,lat
//   node scripts/replay.mjs --case my-case.mjs              for anything a list of arguments cannot say:
//       export const over = ['year', 'lat', 'lon'];
//       export function setup(load) { ... }                 optional, once a side; `load('lib/x.ts')` is that side's module
//       export function call(place, load, ready) { ... }    may be async
//     --args      what goes in each argument, in order: year, lat, lon, or a JSON constant (--args year,lat,'"farmer"')
//     --against   what to compare with: a commit (default: where this branch left main)
//     --years     -3000,0,1500 (default: every year the app draws)   --step  degrees of the grid (default 10)
//     --show      differences to print (default 10)                  --digits  compare numbers to this many figures
//
// The same places in the same order on both sides, with Math.random and Date.now held still. Both sides get this
// checkout's years, so a change to the list of years does not hide a change in an answer.
// Exit 0: every answer the same. 1: some differ. 2: could not compare.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { nodeApp } from './app-modules.mjs';
import { positive } from './counts.mjs';
import { parseArgs, places, plain, report } from './replay-lib.mjs';
import { commitTree, onStop, removeTree } from './trees.mjs';
import { beforeSource } from './visual-before.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(WEB, '..');
const STEP_DEG = 10;
const SHOWN = 10;
const VALUES = ['args', 'case', 'against', 'years', 'step', 'show', 'digits'];

const stop = (message) => {
  console.error(message);
  process.exit(2);
};
// Anything that goes wrong is "could not compare": Node's own exit 1 would read as "some answers differ".
process.on('uncaughtException', (error) => stop(error?.message ?? String(error)));

const named = [];
const values = {};
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--') continue;
  if (!argv[i].startsWith('--')) named.push(argv[i]);
  else if (VALUES.includes(argv[i].slice(2)) && argv[i + 1] !== undefined) values[argv[i].slice(2)] = argv[++i];
  else stop(`Unknown argument ${argv[i]} (see the top of scripts/replay.mjs)`);
}

/** A module written from footsteps-web/ or from the repository root. */
const moduleId = (arg) => arg.replace(/^(\.\/)?(footsteps-web\/)?/, '');

let asked; // { over, setup?, call(place, load, ready), title }
if (values.case) {
  const given = await import(pathToFileURL(path.resolve(values.case)));
  if (!Array.isArray(given.over) || typeof given.call !== 'function') stop(`${values.case} must export \`over\` and \`call\``);
  asked = { over: given.over, setup: given.setup, call: given.call, title: values.case };
} else {
  const [file, name] = named;
  if (!name || values.args === undefined) stop('Usage: node scripts/replay.mjs <module> <function> --args year,lat,lon (or --case FILE)');
  const { over, fill } = parseArgs(values.args);
  asked = {
    over,
    title: `${moduleId(file)} ${name}(${values.args})`,
    setup: (load) => {
      const found = load(moduleId(file))[name];
      if (typeof found !== 'function') throw new Error(`${moduleId(file)} exports no function ${name}`);
      return found;
    },
    call: (place, load, found) => found(...fill(place)),
  };
}

const nowApp = nodeApp(WEB);
const asYear = (text) => (text.trim() && Number.isFinite(Number(text)) ? Number(text) : stop(`--years takes numbers with commas between, not ${values.years}`));
const years = values.years === undefined ? nowApp('lib/constants.ts').PEOPLE_YEARS : values.years.split(',').map(asYear);
const list = places(asked.over, { years, step: positive('--step', values.step ?? STEP_DEG) });
if (!list.length) stop(`--step ${values.step} puts no place on the globe, so nothing would be compared`);
const digits = Number(values.digits ?? 0);

const before = beforeSource(REPO, values.against);
if (before.kind !== 'commit') stop(before.why ?? `${values.against} is a built folder: give a commit`);

let tree = null;
onStop(() => tree && removeTree(tree));
tree = commitTree(REPO, before.sha);
const beforeApp = nodeApp(path.join(tree, 'footsteps-web'));

/** A small seeded generator (mulberry32): each call gets the same "random" numbers on both sides. */
const seeded = (seed) => () => {
  let t = (seed = (seed + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

async function answers(load, side) {
  const { random } = Math;
  const { now } = Date;
  Date.now = () => Date.UTC(2000, 0, 1);
  try {
    Math.random = seeded(0);
    const ready = await asked.setup?.(load);
    const out = [];
    for (let i = 0; i < list.length; i++) {
      Math.random = seeded(i + 1);
      try {
        let value = asked.call(list[i], load, ready);
        if (typeof value?.then === 'function') value = await value;
        // Taken at once: a function may hand back the same object each time and write over it.
        out.push(plain(value, digits));
      } catch (error) {
        out.push({ '[threw]': String(error?.message ?? error) });
      }
    }
    return out;
  } catch (error) {
    stop(`${side}: ${error.message}`);
  } finally {
    Math.random = random;
    Date.now = now;
  }
}

const old = await answers(beforeApp, `at ${before.sha.slice(0, 8)}`);
const current = await answers(nowApp, 'in this checkout');
// Both sides, so that a change which makes every call throw is still shown as a difference.
if ([...old, ...current].every((a) => a?.['[threw]'] !== undefined)) stop(`Every call threw on both sides (${current[0]['[threw]']}): check --args against the function.`);

console.log(`${asked.title}, over ${asked.over.join(', ') || 'nothing'}: ${before.sha.slice(0, 8)} (before) against this checkout (now)`);
const { lines, differ } = report(list, old, current, Number(values.show ?? SHOWN));
console.log(lines.join('\n'));
if (new Set(current.map((a) => JSON.stringify(a))).size === 1 && list.length > 1) console.log('Every call gave one same answer: this grid may not exercise the function.');
process.exit(differ ? 1 : 0);
