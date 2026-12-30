// The other side of `pnpm visual` (docs/ops/visual-regression.md): which build this checkout is compared with, and how it is
// made. It is built from git each time, never committed as pictures: nothing can go stale behind a change that landed unseen.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const git = (repo, ...args) => {
  const run = spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
  return { ok: run.status === 0, out: run.status === 0 ? run.stdout.trim() : '' };
};

/**
 * What to compare with. `against` is a commit, another build's `out` folder, or nothing: where this branch left main.
 *   { kind: 'build', out }    a folder already built
 *   { kind: 'commit', sha }   a commit to build
 *   { kind: 'none', why }     there is nothing to compare, and "no difference" would prove nothing
 */
export function beforeSource(repo, against) {
  if (against && fs.existsSync(path.join(against, 'index.html'))) return { kind: 'build', out: path.resolve(against) };
  const sha = against
    ? git(repo, 'rev-parse', '--verify', '--quiet', `${against}^{commit}`).out
    : git(repo, 'merge-base', 'HEAD', 'main').out || git(repo, 'merge-base', 'HEAD', 'origin/main').out;
  if (!sha) return { kind: 'none', why: against ? `${against} is neither a commit nor a built out/ folder` : 'no main branch to compare with: pass --against REF' };
  const unchanged = git(repo, 'diff', '--quiet', sha).ok && !git(repo, 'ls-files', '--others', '--exclude-standard').out;
  if (unchanged) return { kind: 'none', why: `this checkout is the same as ${sha.slice(0, 8)}: pass --against REF (e.g. HEAD~1)` };
  return { kind: 'commit', sha };
}

/**
 * The `out` folder of a commit's build, kept in `cacheDir` (one commit at a time). Built in a throwaway copy of that commit,
 * with that commit's own dependencies, so this checkout and its `out/` are not touched. `run` stands in for spawnSync in tests.
 */
export function buildCommit(repo, sha, cacheDir, run = spawnSync) {
  const dest = path.join(cacheDir, sha);
  if (fs.existsSync(path.join(dest, 'index.html'))) return dest;
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'visual-before-'));
  const step = (cwd, cmd, ...args) => {
    if (run(cmd, args, { cwd, stdio: 'inherit' }).status !== 0) throw new Error(`Building ${sha.slice(0, 8)} to compare with: \`${cmd} ${args.join(' ')}\` failed`);
  };
  try {
    const tar = path.join(copy, 'source.tar');
    step(repo, 'git', 'archive', '-o', tar, sha);
    step(copy, 'tar', '-xf', tar);
    const web = path.join(copy, 'footsteps-web');
    step(web, 'pnpm', 'install', '--frozen-lockfile', '--prefer-offline');
    step(web, 'pnpm', 'build');
    fs.rmSync(cacheDir, { recursive: true, force: true });
    // Copied beside, then renamed: a run cut off half way leaves no folder that looks built.
    fs.cpSync(path.join(web, 'out'), `${dest}.part`, { recursive: true });
    fs.renameSync(`${dest}.part`, dest);
  } finally {
    fs.rmSync(copy, { recursive: true, force: true });
  }
  return dest;
}
