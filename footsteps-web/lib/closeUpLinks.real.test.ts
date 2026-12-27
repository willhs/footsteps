/** @jest-environment node */
// Every close-up link in docs/ops/close-up-alive.md opens on a group the map draws (and, for `wild=1`, on the animals its words name).
// A change to how people are placed can move every group out of a link's view without failing anything else (2026-12-25: all seven).
// Reads the year images and fauna from the live site, so it is skipped unless asked for (CI asks):
//   pnpm check:links                                   (FOOTSTEPS_BASE=http://... reads another site's data)
// A failing link is answered with the nearest spot that would pass, ready to paste into the doc.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { gridDataFrom, gridUrl, yearUnits, type Pixels } from '@/components/footsteps/hooks/gridData';
import { landUseUrl } from '@/components/footsteps/hooks/landUseGrid';
import { viewBounds } from '@/components/footsteps/hooks/peopleView';
import { buildUnitMorph } from '@/components/footsteps/hooks/unitMorph';
import type { Region } from '@/components/footsteps/hooks/unitRegion';
import { groupsInView, type MorphScene } from '@/components/footsteps/layers/groupsInView';
import { createSiteRanker, type SiteRanker } from '@/components/footsteps/layers/siteRanking';
import { UnitKind } from '@/components/footsteps/layers/units';
import { adjustedGridUrl, adjustedSpreadYear } from '@/lib/adjustedSpread';
import { siteClose } from '@/lib/campSiting';
import { blockKey, blockUrl, faunaCell, presentAt, speciesUrl, type FaunaBlock, type Species } from '@/lib/fauna';
import { flags } from '@/lib/flags';
import { habitatStep, habitatUrl } from '@/lib/habitat';
import { ICE, iceEpochAt, iceMaskFrom, type IceLayers } from '@/lib/iceSheets';
import { epochLayersFrom, PAST_WATER_SCENARIOS, type PastWaterLayers } from '@/lib/pastWater';
import { hash2 } from '@/lib/rng';
import { NO_RIVERS } from '@/lib/riverBanks';
import { decodeRivers } from '@/lib/rivers';
import type { SettlementCatalog } from '@/lib/settlements';
import { bracket } from '@/lib/time';
import { herdSeed, passingAnimal } from '@/lib/wildHerds';
import { exclusionsAt } from '@/lib/worldAt';

const run = process.env.FOOTSTEPS_LINKS === '1' ? describe : describe.skip;
const WEB = path.resolve(__dirname, '..');
const DOC = path.resolve(WEB, '../docs/ops/close-up-alive.md');
const BASE = process.env.FOOTSTEPS_BASE || 'https://footsteps.willhs.me';
/** A group must be this far inside the view, CSS pixels: a phone's width (390, measure-lib.mjs PROFILES) by a desktop's height (800). */
const SEEN = { width: 390, height: 800 };
/** How far round a failing link to look for a spot that would pass, degrees. */
const SEARCH_DEG = 2;
const requireSharp = createRequire(require.resolve('next/package.json'));

type Link = { words: string; query: string; year: number; lat: number; lon: number; zoom: number; wild: boolean };
type Spot = { lon: number; lat: number; kind: number; animal: string | null };

const LINKS: Link[] = [...fs.readFileSync(DOC, 'utf8').matchAll(/\[([^\]]+)\]\(https:\/\/footsteps\.willhs\.me\/\?([^)]+)\)/g)].map(([, words, query]) => {
  const at = new URLSearchParams(query);
  const number = (name: string) => Number(at.get(name) ?? NaN);
  return { words, query, year: number('year'), lat: number('lat'), lon: number('lon'), zoom: number('zoom'), wild: flags(`?${query}`).enabled('wild') };
});

/** The animal a wild link's words promise ("Mammoths, Volga", "Mammoth camp"). */
const PROMISED = /mammoth|reindeer|elephant|bison/i;

async function pixels(source: string | Buffer): Promise<Pixels> {
  const { data, info } = await requireSharp('sharp')(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength) };
}

async function fetched(url: string): Promise<Response> {
  const response = await fetch(BASE + url);
  if (!response.ok) throw new Error(`${BASE}${url}: HTTP ${response.status}`);
  return response;
}
const sitePixels = async (url: string) => pixels(Buffer.from(await (await fetched(url)).arrayBuffer()));
/** A file that ships with the code. */
const own = (file: string) => path.join(WEB, 'public', file);
const red = ({ width, height, data }: Pixels, channel = 0) => Uint8Array.from({ length: width * height }, (_, i) => data[i * 4 + channel]);

/** The inputs that are the same for every year: the images behind group placement, as the grid worker builds them. */
async function placement() {
  const terrainImg = await pixels(own('sites/site_terrain.webp'));
  const waterImg = await pixels(own('water/water_distance.webp'));
  const terrain = { width: terrainImg.width, height: terrainImg.height, depth: red(terrainImg), packed: red(terrainImg, 1) };
  const water = { width: waterImg.width, height: waterImg.height, code: red(waterImg) };
  const pastWater: PastWaterLayers = {
    epochs: await Promise.all(PAST_WATER_SCENARIOS.flatMap((s) => s.epochs).map(async (epoch) => {
      const read = (file: string) => pixels(own(`pastwater/${file}`));
      return epochLayersFrom(epoch, await read(epoch.mask.file), epoch.distance ? await read(epoch.distance.file) : null, epoch.shore ? await read(epoch.shore.file) : null);
    })),
  };
  const ice: IceLayers = { patches: ICE.epochs.flatMap((e) => e.patches), masks: new Map() };
  return { terrain, ice, ranker: createSiteRanker({ terrain, water, pastWater, ice }, 4320) };
}

type Placement = Awaited<ReturnType<typeof placement>>;

/** One year's groups of the cells in `region`, as the page decodes them with no flag changed. */
async function yearIn(year: number, region: Region, { terrain, ice, ranker }: Placement, catalog: SettlementCatalog) {
  const modelled = year < -10000;
  const people = await sitePixels(adjustedSpreadYear(year) ? adjustedGridUrl(year) : gridUrl(year));
  const land = modelled ? null : await sitePixels(landUseUrl(year));
  const data = gridDataFrom(year, people, land, modelled ? terrain : null);
  const habitat = (await sitePixels(habitatUrl(habitatStep(year)))).data;
  for (const patch of iceEpochAt(year)?.patches ?? []) if (!ice.masks.has(patch.id)) ice.masks.set(patch.id, iceMaskFrom(patch, await pixels(own(`ice/${patch.file}`))));
  const sites: SiteRanker = ranker;
  return yearUnits({ year, data, settlement: { catalog, habitat, sites, epochs: exclusionsAt(year, { pastWater: true, ice: true }) } }, region);
}

const within = (box: Region, { lon, lat }: { lon: number; lat: number }) => lon >= box.west && lon <= box.east && lat >= box.south && lat <= box.north;

run('close-up links', () => {
  let places: Placement;
  const catalog: SettlementCatalog = JSON.parse(fs.readFileSync(own('settlements.json'), 'utf8'));
  const rivers = decodeRivers(JSON.parse(fs.readFileSync(own('water/rivers.json'), 'utf8')));
  const sited = (lon: number, lat: number, kind: number) => siteClose(rivers, NO_RIVERS, lon, lat, kind);

  beforeAll(async () => {
    places = await placement();
  }, 120_000);

  it('are in the doc', () => {
    expect(LINKS.length).toBeGreaterThan(0);
  });

  it.each(LINKS)('$words: $query', async (link) => {
    const region = { west: link.lon - SEARCH_DEG, east: link.lon + SEARCH_DEG, south: link.lat - SEARCH_DEG, north: link.lat + SEARCH_DEG };
    // The pair the map draws at this year, and how far through it: a group is where the pair's morph puts it.
    const { y0, y1, f } = bracket(link.year);
    const from = await yearIn(y0, region, places, catalog);
    const to = await yearIn(y1, region, places, catalog);
    const scene: MorphScene = { y0, y1, region, data: buildUnitMorph(from.units, to.units, true), citiesFrom: from.cities ?? [], citiesTo: to.cities ?? [] };
    const { groups } = groupsInView(scene, region, f, y1, sited);

    const species = ((await (await fetched(speciesUrl())).json()) as [string, number, Species['role'], number][])
      .map(([common, kg, role, extinct]) => ({ common, kg, role, extinct: extinct === 1 }));
    const blocks = new Map<string, Promise<FaunaBlock>>();
    // The herd that passes a group (hooks/useWildHerds.ts): the fauna of the view's middle, which is the group's when centred on it.
    const animalAt = async (group: { lon: number; lat: number }) => {
      const cell = faunaCell(group.lon, group.lat)!;
      const key = blockKey(cell);
      if (!blocks.has(key)) blocks.set(key, fetched(blockUrl(key)).then((r) => r.json()));
      return passingAnimal(species, presentAt(await blocks.get(key)!, cell, habitatStep(Math.round(link.year))), hash2(herdSeed(group), 7000))?.name ?? null;
    };
    const promised = link.wild ? link.words.match(PROMISED)?.[0] : undefined;

    const spots: Spot[] = await Promise.all(groups.map(async (g) => ({ lon: g.lon, lat: g.lat, kind: g.kind, animal: link.wild ? await animalAt(g) : null })));
    // Only a forager band is sure of a herd passing (useWildHerds.ts PASSED).
    const passes = (s: Spot) => !link.wild || (s.kind === UnitKind.Band && !!s.animal && (!promised || s.animal.toLowerCase().includes(promised.toLowerCase())));
    const box = viewBounds({ longitude: link.lon, latitude: link.lat, zoom: link.zoom }, SEEN.width, SEEN.height);
    if (spots.some((s) => within(box, s) && passes(s))) return;

    const away = (s: Spot) => Math.hypot((s.lon - link.lon) * Math.cos((link.lat * Math.PI) / 180), s.lat - link.lat);
    const nearest = spots.filter(passes).sort((a, b) => away(a) - away(b))[0];
    const fix = nearest
      ? `Nearest that would pass: ${link.query.replace(/lat=[^&]+/, `lat=${nearest.lat.toFixed(5)}`).replace(/lon=[^&]+/, `lon=${nearest.lon.toFixed(5)}`)}${nearest.animal ? ` (${nearest.animal})` : ''}`
      : `Nothing within ${SEARCH_DEG} degrees would pass.`;
    throw new Error(`No ${link.wild ? `band with ${promised ?? 'a herd'}` : 'group'} in view for "${link.words}". ${fix}`);
  }, 120_000);
});
