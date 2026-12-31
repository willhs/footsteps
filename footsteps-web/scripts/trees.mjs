// Throwaway copies of the repository, so no script has to touch the checkout it is run in (scripts/break.mjs, replay.mjs,
// speed.mjs, prove-guards.mjs).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const MODULES = 'footsteps-web/node_modules';
/** Big read-only inputs that are not in git but that some Python tests read. */
const INPUTS = 'data/raw';

export const git = (repo, ...args) => execFileSync('git', args, { cwd: repo, maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'pipe'] }).toString();

const tempDir = (name) => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), name)));

/** What a checkout holds: committed, edited and new files, nothing ignored. A deleted file is still listed. */
const filesOf = (repo, ...paths) => git(repo, 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...paths).split('\0').filter(Boolean);

function link(repo, copy, inside) {
  const from = path.join(repo, inside);
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(path.dirname(path.join(copy, inside)), { recursive: true });
  fs.symlinkSync(fs.realpathSync(from), path.join(copy, inside));
}

/**
 * The checkout as it is now (committed, edited and new files; nothing ignored), with its git history, in a new folder.
 * `without` leaves one folder out, for a caller that fills it from an older commit.
 */
export function workingCopy(repo, { without } = {}) {
  return filled('tree-', (copy) => {
    // A clone that borrows the objects: `git ls-files` and `git show` answer in the copy as they do here.
    git(repo, 'clone', '--quiet', '--shared', '--no-checkout', repo, copy);
    git(copy, 'reset', '--quiet', git(repo, 'rev-parse', 'HEAD').trim());
    for (const file of filesOf(repo)) {
      if (without && file.startsWith(`${without}/`)) continue;
      const from = path.join(repo, file);
      const stat = fs.lstatSync(from, { throwIfNoEntry: false });
      // Only files and links: a sandbox leaves devices standing at some untracked names.
      if (!stat?.isFile() && !stat?.isSymbolicLink()) continue;
      fs.mkdirSync(path.dirname(path.join(copy, file)), { recursive: true });
      if (stat.isSymbolicLink()) fs.symlinkSync(fs.readlinkSync(from), path.join(copy, file));
      else fs.copyFileSync(from, path.join(copy, file));
    }
    link(repo, copy, MODULES);
    link(repo, copy, INPUTS);
  });
}

/** The Python files of a tree, new and uncommitted ones too, as `{ path: text }`. */
export function pythonSources(tree) {
  const files = filesOf(tree, '*.py').filter((file) => fs.existsSync(path.join(tree, file)));
  return Object.fromEntries(files.map((file) => [file, fs.readFileSync(path.join(tree, file), 'utf8')]));
}

/** The web app as it was at a commit, in a new folder, with this checkout's installed packages. */
export function commitTree(repo, sha) {
  return filled('commit-', (copy) => {
    const tar = execFileSync('git', ['archive', sha, 'footsteps-web'], { cwd: repo, maxBuffer: 1 << 28 });
    execFileSync('tar', ['-x', '-C', copy], { input: tar });
    link(repo, copy, MODULES);
  });
}

/** Removes a tree. The links into the checkout are removed, never followed. */
export const removeTree = (dir) => fs.rmSync(dir, { recursive: true, force: true });

/** A new folder filled by `fill`, or no folder at all. */
function filled(name, fill) {
  const dir = tempDir(name);
  try {
    fill(dir);
  } catch (error) {
    removeTree(dir);
    throw error;
  }
  return dir;
}

/** Runs `cleanUp` once, however the script ends: finished, thrown, Ctrl-C or stopped by whoever started it. */
export function onStop(cleanUp) {
  let done = false;
  const once = () => {
    if (done) return;
    done = true;
    cleanUp();
  };
  process.on('exit', once);
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.on(signal, () => {
      once();
      process.exit(130);
    });
  }
}
