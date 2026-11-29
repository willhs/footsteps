#!/usr/bin/env node
// The share card (public/share-card.jpg): a screenshot of the opening view on real data, map only, with the name over it.
// Run after `pnpm build`, and again when the opening view or the look of the far map changes (docs/ops/first-visit.md):
//
//   node scripts/share-card.mjs                      writes public/share-card.jpg
//   node scripts/share-card.mjs --out /tmp/card.jpg  elsewhere, to look first
import { chromium } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveStatic } from './static-server.mjs';
import { dataRoots, findDataRoot } from './visual-lib.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SIZE = { width: 1200, height: 630 }; // lib/share.ts SHARE_IMAGE (Open Graph's recommended size)
const GPU_ARGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
const SETTLE_MS = 6000; // after the loading flag: the Earth and firelight upload and draw
const TITLE = 'Footsteps of Time';
const LINE = 'Where people lived, from 100,000 BCE to today';

const at = process.argv.indexOf('--out');
const out = at > 0 ? path.resolve(process.argv[at + 1]) : path.join(WEB, 'public', 'share-card.jpg');

const dataRoot = findDataRoot(WEB);
if (!dataRoot) throw new Error('No real data: need data/tiles/grid here or in the primary checkout.');
const { server, base } = await serveStatic([path.join(WEB, 'out'), ...dataRoots(dataRoot)]);
const browser = await chromium.launch({ args: GPU_ARGS });
try {
  const page = await browser.newPage({ viewport: SIZE });
  // The opening view (no year or camera in the address), without the hints, with time-based animation stopped.
  await page.goto(`${base}/?still=1&hints=0`);
  await page.waitForSelector('main[data-loading="false"] canvas', { timeout: 60_000 });
  await page.waitForTimeout(SETTLE_MS);
  await page.evaluate(
    ({ title, line }) => {
      const style = document.createElement('style');
      // Only the map: every panel and control hidden (deck.gl's canvas by its id; the timeline draws on one too).
      if (!document.querySelector('canvas[id^="deckgl"], canvas#deckgl-overlay')) throw new Error('No deck.gl canvas to keep');
      style.textContent = 'body * { visibility: hidden !important } canvas[id^="deckgl"], #share, #share * { visibility: visible !important }';
      document.head.appendChild(style);
      const share = document.createElement('div');
      share.id = 'share';
      share.style.cssText =
        'position:fixed;inset:auto 0 0 0;z-index:100;padding:90px 56px 40px;font-family:var(--ov-font);color:#f3f1ec;' +
        'background:linear-gradient(to top, rgba(5,6,10,0.92) 35%, rgba(5,6,10,0))';
      const h = document.createElement('div');
      h.textContent = title;
      h.style.cssText = 'font-size:64px;font-weight:700;letter-spacing:-0.02em;line-height:1.1';
      const p = document.createElement('div');
      p.textContent = line;
      p.style.cssText = 'font-size:28px;margin-top:8px;color:#ffe2aa';
      share.append(h, p);
      document.body.appendChild(share);
    },
    { title: TITLE, line: LINE },
  );
  await page.screenshot({ path: out, type: 'jpeg', quality: 86 });
  console.log(`wrote ${out}`);
} finally {
  await browser.close();
  server.close();
}
