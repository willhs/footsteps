'use client';

// Listens to the view for `?sound=1`: a few times a second it reads the spot under the view's centre and sets the mix (lib/soundscape.ts).
// Nothing here runs until the button is pressed.
import { useEffect, useRef, useState } from 'react';
import { wetAt } from '@/lib/demTiles';
import { animClock } from '@/lib/gait';
import { readHabitat } from '@/lib/habitat';
import { solarNowMs } from '@/lib/solarClock';
import { startSound } from '@/lib/soundEngine';
import { heard, mixFor, type Scene, type Way } from '@/lib/soundscape';
import { solarAltitude, sunHours, sunPosition } from '@/lib/sunTime';
import type { WorldAt } from '@/lib/worldAt';
import { memberAt, type WildHerd } from '@/lib/wildHerds';
import { UnitKind } from '../layers/units';
import type { GroupsInView } from '../layers/groupsInView';
import useHabitatLookups from './useHabitatLookups';

const LISTEN_MS = 250;
const M_PER_DEG = 111_320;
/** How far a group's homes reach, metres: inside it the fires and the work are at hand. */
const GROUP_M: Record<number, { way: Way; reach: number }> = {
  [UnitKind.Band]: { way: 'band', reach: 15 },
  [UnitKind.Camp]: { way: 'camp', reach: 60 },
  [UnitKind.Village]: { way: 'village', reach: 140 },
};
/** Water is looked for at these distances, metres. */
const WATER_RINGS_M = [0, 30, 70, 120, 200] as const;
const RING_POINTS = 8;

export type Listening = {
  view: { longitude: number; latitude: number; zoom: number };
  time: number;
  inView: GroupsInView | null;
  world: WorldAt;
  herds: readonly WildHerd[];
};

function waterMetres(lon: number, lat: number, world: WorldAt): number {
  const perLon = M_PER_DEG * Math.max(0.05, Math.cos((lat * Math.PI) / 180));
  for (const r of WATER_RINGS_M) {
    if (world.banks.inRiver(lon, lat, r)) return r;
    for (let k = 0; k < (r ? RING_POINTS : 1); k++) {
      const a = (k / RING_POINTS) * Math.PI * 2;
      if (wetAt(lon + (r * Math.cos(a)) / perLon, lat + (r * Math.sin(a)) / M_PER_DEG, world)) return r;
    }
  }
  return Infinity;
}

/** What there is to hear at the view's centre now. */
function sceneOf({ view, inView, world, herds }: Listening, habitat: Uint8ClampedArray | null): Scene {
  const { longitude: lon, latitude: lat, zoom } = view;
  const metresTo = (x: number, y: number) => Math.hypot((x - lon) * Math.cos((lat * Math.PI) / 180), y - lat) * M_PER_DEG;
  const now = new Date(solarNowMs());
  const cell = habitat ? readHabitat(habitat, lon, lat) : null;
  let group: Scene['group'] = null;
  for (const g of inView?.groups ?? []) {
    const kind = GROUP_M[g.kind];
    const metres = kind ? Math.max(0, metresTo(g.lon, g.lat) - kind.reach) : Infinity;
    if (kind && metres < (group?.metres ?? Infinity)) group = { way: kind.way, metres };
  }
  const clock = animClock();
  return {
    zoom, group,
    sun: solarAltitude(lon, lat, sunPosition(now)),
    morning: sunHours(lon, now) < 12,
    surface: cell?.surface ?? 'land', biome: cell?.biome ?? null, tempC: cell?.tempC ?? null, precipMm: cell?.precipMm ?? null,
    waterM: waterMetres(lon, lat, world),
    herdM: Math.min(Infinity, ...herds.map((h) => metresTo(...memberAt(h, h.members[Math.floor(h.members.length / 2)], clock)))),
  };
}

export default function useSoundscape(listening: Listening): { on: boolean; toggle: () => void; words: string } {
  const [on, setOn] = useState(false);
  const [words, setWords] = useState('');
  const { step } = useHabitatLookups(on, listening.time, null);
  const latest = useRef({ listening, step });
  latest.current = { listening, step };
  useEffect(() => {
    if (!on) return;
    const engine = startSound();
    const listen = () => {
      const mix = mixFor(sceneOf(latest.current.listening, latest.current.step));
      engine.play(mix);
      setWords(heard(mix));
    };
    listen();
    const timer = setInterval(listen, LISTEN_MS);
    return () => {
      clearInterval(timer);
      engine.close();
    };
  }, [on]);
  return { on, toggle: () => setOn(!on), words };
}
