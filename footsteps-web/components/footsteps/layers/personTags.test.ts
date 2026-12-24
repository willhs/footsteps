// Selection only; the layer class needs WebGL and is not imported here.
jest.mock('@deck.gl/layers', () => ({ ScatterplotLayer: class {} }));
import { UnitKind } from './units';
import { peopleForGroups, type Person } from './peopleGen';
import { epochHour, planDay } from '@/lib/routine';
import { MAX_TAGS, MIN_TAG_SCALE, TAG_GAP_PX, TAG_ZOOM, chooseTags, groundProjector, tagText, tagVisibility } from './personTags';
import { WebMercatorViewport } from '@deck.gl/core';
import type { ShownName } from '@/lib/nameBook';
import { VILLAGE_ZOOM, chooseVillageLabels, labelParts, overlaps, villageVisibility, type MeasureText, type Project, type Village } from './mapLabels';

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
      return { x0: x + 13, x1: x + 13 + t.parts.text.length * 6.6, y0: y - 6, y1: y + 6 };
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
    const next = choose({ max: 1, kept: new Set([far.key]) });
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

const shown = (roman: string, script: ShownName['script'] = null): ShownName => ({ roman, script, claim: '', notes: [] });
// Every character 10 px, a cuneiform sign 30: far from the Latin average the chooser once assumed.
const measureText: MeasureText = (text, script) => [...text].length * (script === 'Xsux' ? 30 : 10);
const anna = shown('Anna', { code: 'Xsux', text: '𒀭𒈾' });

describe('tags with imagined names', () => {
  it('read script form, name, then role and age; without a script form the Latin letters alone', () => {
    const [tag] = choose({ max: 1, nameOf: () => anna, measureText });
    expect(tag.parts).toEqual({ script: { code: 'Xsux', text: '𒀭𒈾' }, text: `Anna · ${tagText(tag.person)}` });
    expect(labelParts(shown('Anna'), 'potter, 34')).toEqual({ script: null, text: 'Anna · potter, 34' });
    expect(labelParts(null, 'potter, 34')).toEqual({ script: null, text: 'potter, 34' });
  });

  it('never overlap when the script signs are much wider than Latin letters', () => {
    const tags = choose({ nameOf: () => anna, measureText });
    expect(tags.length).toBeGreaterThan(2);
    expect(tags.length).toBeLessThan(choose().length);
    const boxes = tags.map(({ x, y, parts }) => ({
      x0: x + TAG_GAP_PX,
      x1: x + TAG_GAP_PX + 2 * 30 + measureText(parts.text, null),
      y0: y - 6,
      y1: y + 6,
    }));
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false)));
  });

  it('keep out of the screen already taken by village names', () => {
    const blocked = [{ x0: 0, y0: 0, x1: size.width / 2, y1: size.height }];
    const tags = choose({ blocked });
    expect(tags.length).toBeGreaterThan(0);
    for (const t of tags) expect(t.x).toBeGreaterThan(size.width / 2 - TAG_GAP_PX);
  });

  it('are only named when they might fit', () => {
    const nameOf = jest.fn(() => anna);
    const tags = choose({ nameOf, measureText });
    expect(nameOf.mock.calls.length).toBeLessThan(people.length);
    expect(nameOf.mock.calls.length).toBeGreaterThanOrEqual(tags.length);
  });
});

describe('village names', () => {
  // A grid of villages 20 px apart, the first at the view centre: far closer than their names are wide.
  const villages: Village[] = Array.from({ length: 400 }, (_, i) => {
    const at: [number, number] = [village.lon + ((i % 20) * 7) / 109_000, village.lat - (Math.floor(i / 20) * 7) / 111_320];
    return { home: at, position: at };
  });
  const names = (over: Partial<Parameters<typeof chooseVillageLabels>[0]> = {}) =>
    chooseVillageLabels({ villages, project, size, nameOf: () => shown('Tulamun'), measureText, ...over });

  it('are those nearest the centre that fit, capped, never overlapping', () => {
    const labels = names();
    expect(labels[0].village).toBe(villages[0]);
    expect(labels.length).toBeGreaterThan(3);
    labels.forEach((a, i) => labels.slice(i + 1).forEach((b) => expect(overlaps(a.box, b.box)).toBe(false)));
    expect(names({ max: 2 })).toHaveLength(2);
  });

  it('keep the ones shown last time', () => {
    const all = names();
    const last = all[all.length - 1];
    expect(names({ max: 1, kept: new Set([last.key]) })[0].village).toBe(last.village);
  });

  it('fade in once villages are far enough apart to say which is named', () => {
    expect(villageVisibility(VILLAGE_ZOOM.from)).toBe(0);
    expect(villageVisibility(VILLAGE_ZOOM.full)).toBe(1);
  });
});
