// Check that browsers decode the population WebPs to exactly the levels Pillow
// reads from the same files (the grid_image.py reference), in every engine.
//   pnpm check:browser --only webp-decode [-- year ...]      (GRID_DIR=/abs/path for another folder of images)
// The page runs the same steps as gridData.ts decodeYearGrid: fetch, createImageBitmap
// with colour conversion and premultiplication off, canvas, getImageData; then
// hashes the R and G bytes of every pixel.
import { firefox, webkit } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { context } from './context.mjs';

const { browser: chromium, dataRoot, args, NotRun } = context();
const gridDir = process.env.GRID_DIR ?? (dataRoot && path.join(dataRoot, 'data', 'tiles', 'grid'));
if (!gridDir) throw new NotRun('no population images: pass --data DIR or set GRID_DIR');
const years = args.map(Number);
if (!years.length) years.push(-10000, -1000, 0, 1900);
const missing = years.filter((year) => !existsSync(path.join(gridDir, `humans_${year}.webp`)));
if (missing.length) throw new NotRun(`no humans_<year>.webp for ${missing.join(', ')} in ${gridDir}`);

function reference(year) {
  try {
    return execFileSync(
      'python3',
      [
        '-c',
        'import sys,hashlib,numpy as np;from PIL import Image;a=np.array(Image.open(sys.argv[1]));print(hashlib.sha256(a[...,:2].tobytes()).hexdigest())',
        path.join(gridDir, `humans_${year}.webp`),
      ],
      { encoding: 'utf8' },
    ).trim();
  } catch (error) {
    if (/ModuleNotFoundError|ENOENT/.test(String(error.message))) throw new NotRun('python3 with numpy and Pillow is needed for the reference');
    throw error;
  }
}

const server = http.createServer(async (req, res) => {
  if (req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><title>decode</title>');
    return;
  }
  const file = path.join(gridDir, path.basename(new URL(req.url, 'http://x').pathname));
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': 'image/webp', 'Access-Control-Allow-Origin': '*' });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

let failed = false;
const missingEngines = [];
for (const [name, engine] of [['chromium', chromium], ['firefox', firefox], ['webkit', webkit]]) {
  let browser;
  try {
    // Chromium is the run's one browser; the other engines are started here, where they are installed.
    browser = engine === chromium ? chromium : await engine.launch();
  } catch (error) {
    console.log(`${name}: not installed (${String(error).split('\n')[0]})`);
    missingEngines.push(name);
    continue;
  }
  const page = await browser.newPage();
  await page.goto(base);
  for (const year of years) {
    const got = await page.evaluate(async (url) => {
      const response = await fetch(url);
      const bmp = await createImageBitmap(await response.blob(), {
        colorSpaceConversion: 'none',
        premultiplyAlpha: 'none',
      });
      const { width: w, height: h } = bmp;
      const canvas = new OffscreenCanvas(w, h);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(bmp, 0, 0);
      const px = ctx.getImageData(0, 0, w, h).data;
      const rg = new Uint8Array(w * h * 2);
      for (let i = 0; i < w * h; i++) {
        rg[i * 2] = px[i * 4];
        rg[i * 2 + 1] = px[i * 4 + 1];
      }
      const digest = await crypto.subtle.digest('SHA-256', rg);
      return {
        size: [w, h],
        hash: [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join(''),
      };
    }, `${base}/humans_${year}.webp`);
    const want = reference(year);
    const ok = got.hash === want && got.size.join('x') === '4320x2160';
    failed ||= !ok;
    console.log(`${name} ${year}: ${ok ? 'identical to Pillow' : `MISMATCH ${got.hash} vs ${want}`} (${got.size.join('x')})`);
  }
  if (browser !== chromium) await browser.close();
  else await page.close();
}
server.close();
if (failed) throw new Error('a browser decodes a population image differently from Pillow');
if (missingEngines.length) throw new NotRun(`not checked in ${missingEngines.join(', ')}: could not start (pnpm exec playwright install)`);
