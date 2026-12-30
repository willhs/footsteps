/** @jest-environment node */
// The parts of scripts/visual.mjs that need no browser (docs/ops/visual-regression.md): the scene table, the URLs, which data a
// server answers with, which build a run compares with, and the image comparison. The browser run itself is the script.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { serveStatic } from '../scripts/static-server.mjs';
import { beforeSource, buildCommit } from '../scripts/visual-before.mjs';
import { DEVICES, MAX_DIFF_RATIO, SCENES, VIEWPORT, compareShots, dataRoots, sceneUrl } from '../scripts/visual-lib.mjs';

/** A 320 x 200 picture: a dark ground with a lit disc, standing in for a screenshot. */
async function picture(disc: [number, number, number] = [255, 220, 160]): Promise<Buffer> {
  const { width, height } = { width: 320, height: 200 };
  const px = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const inDisc = (x - 160) ** 2 + (y - 100) ** 2 < 60 ** 2;
      const [r, g, b] = inDisc ? disc : [20, 30, 40 + (x >> 3)];
      px.set([r, g, b], (y * width + x) * 3);
    }
  return sharp(px, { raw: { width, height, channels: 3 } }).png().toBuffer();
}

describe('scene table', () => {
  it('has about ten scenes, each with its own id', () => {
    const ids = SCENES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(9);
    expect(ids.length).toBeLessThanOrEqual(12);
  });

  it('puts every scene at one fixed year, view and still clock', () => {
    for (const s of SCENES) {
      const url = new URL(sceneUrl('http://x/', s));
      expect(url.searchParams.get('still')).toBe('1');
      expect(Number(url.searchParams.get('year'))).toBe(s.year);
      if (s.lat !== undefined) expect(Number(url.searchParams.get('zoom'))).toBe(s.zoom);
    }
  });

  it('covers every look of the people and the 3D landscape', () => {
    const modes = SCENES.map((s) => s.query?.mode);
    expect(modes).toEqual(expect.arrayContaining(['units', 'grid']));
    expect(SCENES.some((s) => (s.zoom ?? 0) >= 8 && !s.query.mode)).toBe(true);
    expect(SCENES.map((s) => s.interact)).toEqual(expect.arrayContaining(['hover', 'person']));
  });

  it('shoots no scene before the people are drawn, and none with a look whose data is not built', () => {
    for (const s of SCENES) {
      expect(s.drawn).toContain('[data-marks]:not([data-marks="0"])');
      const url = new URL(sceneUrl('http://x/', s));
      expect(url.searchParams.get('terrain_tiles')).toBe('0');
      expect(url.searchParams.get('spread')).toBe('0');
    }
  });

  it('waits for the groups, not the glow, in the close scenes of the default look', () => {
    const doggerland = SCENES.find((s) => s.id === 'doggerland-10000bce-3d')!;
    expect(doggerland.drawn).toContain('[data-look="groups"]');
  });

  it('keeps the viewports the scenes are framed for', () => {
    expect(VIEWPORT).toEqual({ width: 1280, height: 800 });
    expect(DEVICES.phone.viewport).toEqual({ width: 390, height: 844 });
  });

  it('keeps one scene on a touch phone', () => {
    expect(SCENES.filter((s) => s.device === 'phone').map((s) => s.interact)).toEqual(['tap']);
    expect(DEVICES.phone).toMatchObject({ hasTouch: true, isMobile: true });
  });
});

const tmp: string[] = [];
const tmpDir = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visual-test-'));
  tmp.push(dir);
  return dir;
};
const write = (root: string, file: string, text: string) => {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), text);
};
afterAll(() => tmp.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

/** What a server over a checkout's local data answers for a path (node's own http: jest's node environment has fetch). */
async function served(root: string, urlPath: string) {
  const { server, base } = await serveStatic(dataRoots(root));
  try {
    const res = await fetch(base + urlPath);
    return { status: res.status, body: res.ok ? await res.text() : '' };
  } finally {
    server.close();
  }
}

describe('local data', () => {
  it('serves what deploy publishes: the modelled years over an old image of the same year in grid', async () => {
    const root = tmpDir();
    write(root, 'data/tiles/grid/humans_-11000.webp', 'old image');
    write(root, 'data/tiles/prehistory/humans_-11000.webp', 'published image');
    write(root, 'data/tiles/grid/humans_1900.webp', 'measured year');
    expect(await served(root, '/grid/humans_-11000.webp')).toEqual({ status: 200, body: 'published image' });
    expect(await served(root, '/grid/humans_1900.webp')).toEqual({ status: 200, body: 'measured year' });
  });

  it('says once which people image this machine lacks', async () => {
    const root = tmpDir();
    write(root, 'data/tiles/grid/humans_1900.webp', 'x');
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { server, base } = await serveStatic(dataRoots(root));
    const statuses = [];
    for (let i = 0; i < 2; i++) statuses.push((await fetch(`${base}/grid/humans_1960.webp?v=2`)).status);
    await fetch(`${base}/favicon.ico`);
    server.close();
    expect(statuses).toEqual([404, 404]);
    expect(warn.mock.calls).toEqual([[expect.stringMatching(/^DATA GAP \/grid\/humans_1960\.webp /)]]);
    warn.mockRestore();
  });
});

describe('the build compared with', () => {
  /** A repository on main with one committed page, then a branch that changes it. */
  function repo() {
    const root = tmpDir();
    const git = (...args: string[]) => {
      const run = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: root, encoding: 'utf8' });
      if (run.status !== 0) throw new Error(run.stderr);
      return run.stdout.trim();
    };
    git('init', '-q', '-b', 'main');
    write(root, 'footsteps-web/page.txt', 'main page');
    git('add', 'footsteps-web/page.txt');
    git('commit', '-qm', 'one');
    const main = git('rev-parse', 'HEAD');
    git('switch', '-qc', 'work');
    return { root, git, main };
  }

  it('is where the branch left main, with a change committed or not', () => {
    const { root, git, main } = repo();
    write(root, 'footsteps-web/page.txt', 'changed page');
    expect(beforeSource(root)).toEqual({ kind: 'commit', sha: main });
    git('commit', '-qam', 'two');
    expect(beforeSource(root)).toEqual({ kind: 'commit', sha: main });
  });

  it('is nothing when the checkout is what it would be compared with, never a vacuous pass', () => {
    const { root } = repo();
    expect(beforeSource(root)).toMatchObject({ kind: 'none', why: expect.stringContaining('--against') });
    expect(beforeSource(root, 'no-such-ref')).toMatchObject({ kind: 'none' });
  });

  it('can be another build already on disk', () => {
    const { root } = repo();
    const out = tmpDir();
    write(out, 'index.html', 'built');
    expect(beforeSource(root, out)).toEqual({ kind: 'build', out });
  });

  it('is built from the commit, not from the files on disk, and built once', () => {
    const { root, main } = repo();
    write(root, 'footsteps-web/page.txt', 'changed page');
    const cache = path.join(tmpDir(), 'before');
    const built: string[] = [];
    // git and tar are real; `pnpm build` is stood in for by copying the page it was given into out/.
    const run = (cmd: string, args: string[], options: { cwd: string }) => {
      if (cmd !== 'pnpm') return spawnSync(cmd, args, { cwd: options.cwd });
      built.push(args[0]);
      if (args[0] === 'build') write(options.cwd, 'out/index.html', fs.readFileSync(path.join(options.cwd, 'page.txt'), 'utf8'));
      return { status: 0 };
    };
    const out = buildCommit(root, main, cache, run as unknown as typeof spawnSync);
    expect(fs.readFileSync(path.join(out, 'index.html'), 'utf8')).toBe('main page');
    expect(buildCommit(root, main, cache, run as unknown as typeof spawnSync)).toBe(out);
    expect(built).toEqual(['install', 'build']);
    expect(fs.readFileSync(path.join(root, 'footsteps-web/page.txt'), 'utf8')).toBe('changed page');
  });

  it('leaves no half-built folder when the build fails', () => {
    const { root, main } = repo();
    const cache = path.join(tmpDir(), 'before');
    const run = (cmd: string, args: string[], options: { cwd: string }) =>
      cmd === 'pnpm' ? { status: 1 } : spawnSync(cmd, args, { cwd: options.cwd });
    expect(() => buildCommit(root, main, cache, run as unknown as typeof spawnSync)).toThrow('pnpm install');
    expect(fs.existsSync(path.join(cache, main))).toBe(false);
  });
});

describe('comparison', () => {
  it('calls the same picture the same, with no differing pixel and no sheet', async () => {
    const v = await compareShots(await picture(), await picture());
    expect(v).toMatchObject({ status: 'same', diffPixels: 0 });
    expect((v as { sheet?: Buffer }).sheet).toBeUndefined();
  });

  it('tells a changed colour and returns a before | after | diff sheet', async () => {
    const v = await compareShots(await picture(), await picture([255, 80, 160]));
    expect(v.status).toBe('differs');
    expect(v.ratio).toBeGreaterThan(MAX_DIFF_RATIO);
    const sheet = await sharp((v as { sheet?: Buffer }).sheet).metadata();
    expect(sheet.width).toBe(320 * 3 + 20);
    expect(sheet.height).toBe(200);
  });

  it('lets a few stray pixels through, not a patch', async () => {
    const { data, info } = await sharp(await picture()).raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < 10; i++) data.set([255, 0, 0], (5 * info.width + 5 + i * 3) * info.channels);
    const few = await sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } }).png().toBuffer();
    expect((await compareShots(await picture(), few)).status).toBe('same');
  });

  it('tells a picture of another size', async () => {
    const small = await sharp(await picture()).resize(160, 100).png().toBuffer();
    expect((await compareShots(await picture(), small)).status).toBe('differs');
  });
});
