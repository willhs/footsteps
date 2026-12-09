// Selection only; the layer class needs WebGL and is not imported here.
jest.mock('@deck.gl/layers', () => ({ ScatterplotLayer: class {} }));
import { UnitKind } from './units';
import { peopleForGroups, type Person } from './people';
import { epochHour, planDay } from '@/lib/routine';
import { MAX_TAGS, MIN_TAG_SCALE, TAG_ZOOM, chooseTags, groundProjector, tagSizeFix, tagText, tagVisibility, type Project } from './personTags';
import { WebMercatorViewport } from '@deck.gl/core';

const village = { lon: 31.131, lat: 30.8885, kind: UnitKind.Village, people: 150 };
const people = peopleForGroups([village], 1500);
const size = { width: 1200, height: 800 };
// A flat map at about 0.35 m per pixel, centred on the village.
const M_PER_PX = 0.35;
const project: Project = ([lon, lat]) => ({
  x: size.width / 2 + ((lon - village.lon) * 111_320 * Math.cos((village.lat * Math.PI) / 180)) / M_PER_PX,
  y: size.height / 2 - ((lat - village.lat) * 111_320) / M_PER_PX,
  scale: 1,
});
const choose = (over: Partial<Parameters<typeof chooseTags>[0]> = {}) =>
  chooseTags({ people, clock: 10, centre: [village.lon, village.lat], size, project, ...over });

describe('tags', () => {
  it('say role and age', () => {
    const p = people.find((q) => q.role === 'potter') ?? people[0];
    expect(tagText(p)).toBe(`${p.role}, ${p.age}`);
  });

  it('fade in with zoom, and are gone below the threshold', () => {
    expect(tagVisibility(TAG_ZOOM.from - 0.1)).toBe(0);
    expect(tagVisibility(TAG_ZOOM.full)).toBe(1);
    const mid = tagVisibility((TAG_ZOOM.from + TAG_ZOOM.full) / 2);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });

  it('are capped and never overlap', () => {
    const tags = choose();
    expect(tags.length).toBeGreaterThan(5);
    expect(tags.length).toBeLessThanOrEqual(MAX_TAGS);
    expect(choose({ max: 3 })).toHaveLength(3);
    // Boxes as the chooser draws them: starting 13 px right of the print, ~6.6 px a letter, 12 px tall.
    const boxes = tags.map((t) => {
      const { x, y } = project(t.position);
      return { x0: x + 13, x1: x + 13 + t.text.length * 6.6, y0: y - 6, y1: y + 6 };
    });
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        expect(a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1).toBe(false);
      }
  });

  it('follow the walker: the position is the newest print, and it changes with the clock', () => {
    const early = choose({ clock: 0 });
    const later = choose({ clock: 20 });
    const first = early[0];
    const same = later.find((t) => t.person.id === first.person.id);
    expect(first.position).not.toEqual(first.person.position);
    // someone moved between the two moments
    const moved = early.some((t) => {
      const l = later.find((u) => u.person.id === t.person.id);
      return l && (l.position[0] !== t.position[0] || l.position[1] !== t.position[1]);
    });
    expect(moved).toBe(true);
    expect(same === undefined || same.person === first.person).toBe(true);
  });

  it('keep the people tagged last time ahead of nearer strangers', () => {
    const all = choose();
    // Someone far from the centre who fits; pretend they were tagged last time and ask for one tag.
    const far = all[all.length - 1];
    const next = choose({ max: 1, kept: new Set([far.person.id]) });
    expect(next[0].person.id).toBe(far.person.id);
  });

  it('skip people off screen or far from the view', () => {
    expect(choose({ centre: [village.lon + 1, village.lat] })).toHaveLength(0);
    const offScreen: Project = () => ({ x: -50, y: -50, scale: 1 });
    expect(choose({ project: offScreen })).toHaveLength(0);
  });

  it('leave out tags drawn too small to read (near the horizon of a tilted view)', () => {
    const far: Project = (lonLat) => ({ ...project(lonLat), scale: MIN_TAG_SCALE - 0.01 });
    expect(choose({ project: far })).toHaveLength(0);
    const near: Project = (lonLat) => ({ ...project(lonLat), scale: MIN_TAG_SCALE + 0.01 });
    expect(choose({ project: near }).length).toBeGreaterThan(0);
  });

  it('handle an empty crowd', () => {
    expect(choose({ people: [] as Person[] })).toEqual([]);
  });
});

describe('tags with the daily routine', () => {
  // Spring equinox, local noon at the village.
  const ms = Date.UTC(2026, 2, 20, 12) - (village.lon / 15) * 3_600_000;
  const routine = { epoch: epochHour(ms), ms };
  const onTrip = people.find((p) => {
    const a = planDay(p, routine.epoch).away;
    return a?.kind === 'trip' && a.dist > 1500 && a.dist < 2500 && p.age >= 15;
  })!;
  const plan = planDay(onTrip, routine.epoch);

  it('find a person where their trip has taken them, not at their spot', () => {
    if (plan.away?.kind !== 'trip') throw new Error('expected a trip');
    // Noon is inside a trip only if the plan says so; move the clock to the middle of this one.
    const mid = (plan.from + plan.to) / 2;
    const at = { epoch: routine.epoch, ms: ms + (mid - 12) * 3_600_000 };
    const dest: [number, number] = [
      onTrip.position[0] + (Math.cos(plan.away.bearing) * plan.away.dist) / (111_320 * Math.cos((village.lat * Math.PI) / 180)),
      onTrip.position[1] + (Math.sin(plan.away.bearing) * plan.away.dist) / 111_320,
    ];
    // Looking at the village they are gone from view...
    expect(choose({ routine: at }).some((t) => t.person === onTrip)).toBe(false);
    // ...looking at where they work, their tag is there, with the print a few metres from the destination.
    const projectAtDest: Project = ([lon, lat]) => ({
      x: size.width / 2 + ((lon - dest[0]) * 111_320 * Math.cos((village.lat * Math.PI) / 180)) / M_PER_PX,
      y: size.height / 2 - ((lat - dest[1]) * 111_320) / M_PER_PX,
      scale: 1,
    });
    const tag = choose({ routine: at, centre: dest, project: projectAtDest }).find((t) => t.person === onTrip);
    expect(tag).toBeDefined();
    const dLon = (tag!.position[0] - dest[0]) * 111_320 * Math.cos((village.lat * Math.PI) / 180);
    const dLat = (tag!.position[1] - dest[1]) * 111_320;
    expect(Math.hypot(dLon, dLat)).toBeLessThan(12 * 1.6);
  });

  it('are unchanged without a routine', () => {
    expect(choose().map((t) => t.person.id)).toEqual(choose({ routine: undefined }).map((t) => t.person.id));
  });
});

describe('tags on the close-up\'s raised ground', () => {
  // Bird's-eye at zoom 17.4 over ground drawn 600 m up (a highland village, relief exaggerated), as Will saw it.
  const viewport = new WebMercatorViewport({ longitude: 39.04, latitude: 12.03, zoom: 17.4, pitch: 0, bearing: 0, width: 1200, height: 800 });
  const raised = () => 600;
  const someone: [number, number] = [39.0415, 12.0305];
  it('puts a tag where its person is drawn, standing on the raised ground', () => {
    const [px, py] = viewport.project([someone[0], someone[1], 600]);
    const tag = groundProjector(viewport, [39.04, 12.03], raised)(someone);
    expect(Math.hypot(tag.x - px, tag.y - py)).toBeLessThan(0.5);
    // At z = 0 the same person's tag sat well off toward the centre: the bug.
    const flat = groundProjector(viewport, [39.04, 12.03], () => 0)(someone);
    expect(Math.hypot(flat.x - px, flat.y - py)).toBeGreaterThan(20);
  });
  it('keeps tags full size zoomed in, so they are not dropped as unreadable', () => {
    const tag = groundProjector(viewport, [39.04, 12.03], raised)(someone);
    expect(tag.scale).toBeGreaterThan(MIN_TAG_SCALE);
    expect(tag.scale).toBeCloseTo(1, 1);
  });
});

test('tags keep their size when the lifted close-up camera stands back from the ground (zoom 20 drew them at half size)', () => {
  const view = { longitude: 20, latitude: -24, zoom: 20, pitch: 0, bearing: 0, width: 1280, height: 900 };
  const flat = new WebMercatorViewport(view);
  const GROUND_M = 1600;
  // Camera on its ground: no change.
  const onGround = new WebMercatorViewport({ ...view, position: [0, 0, GROUND_M] });
  expect(tagSizeFix(onGround, flat, [20, -24], GROUND_M)).toBeCloseTo(1, 3);
  // Camera 100 m too high at zoom 20 (it stands ~93 m up): pixel sizes drawn at about half, so the tag is drawn about twice as big.
  const tooHigh = new WebMercatorViewport({ ...view, position: [0, 0, GROUND_M + 100] });
  const fix = tagSizeFix(tooHigh, flat, [20, -24], GROUND_M);
  expect(fix).toBeGreaterThan(0.4);
  expect(fix).toBeLessThan(0.55);
});
