'use client';

// Plays a person's day (`?follow=1`, lib/followDay.ts): each frame moves the one sun clock and the camera, so the light, the fires and
// everyone else's day go with it. Any hand on the map, Escape or the Stop button ends it, and the time-of-day dial is left at that hour.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScatterplotLayer, PathLayer } from '@deck.gl/layers';
import type { Layer } from '@deck.gl/core';
import { drawnGroundZ } from '@/lib/demTiles';
import { beatZoom, dayBeats, momentAt, playSeconds, progressAt, type Beat } from '@/lib/followDay';
import { animClock, newestPrint } from '@/lib/gait';
import { describeState, epochHour, planOf, stateAt, type DayPlan } from '@/lib/routine';
import { setSolarClockAt, slideSolarClockTo } from '@/lib/solarClock';
import { localHourAt } from '@/lib/sunTime';
import { dialInstant, wrapHour } from '@/lib/timeOfDay';
import { PeopleLayer, footprintData, routineProps } from '../layers/PeopleLayer';
import type { Person } from '../layers/peopleGen';
import type { MapCameraState } from '../views/MapCamera';
import type { ViewContext } from './viewContext';
import { OVER_ALL } from '../layers/stacking';

/** The page (light, card, labels) is told of the hour this often, milliseconds; the shaders read the clock every frame anyway. */
const TELL_MS = 125;
/** How quickly the camera closes on where it should be, seconds: position, then zoom. */
const PAN_EASE_S = 0.35;
const ZOOM_EASE_S = 1.1;
/** A frame longer than this (a hidden tab, a stall) counts as this much playing time, seconds. */
const LONGEST_FRAME_S = 0.1;
/** A place is added to the trail once they are this far from the last, degrees (about 3 m). */
const TRAIL_STEP_DEG = 3e-5;
/** The ring round them. The app's warm colour: people are the only warm thing on the map. */
const WARM: [number, number, number] = [255, 226, 170];
const RING_PX = 17;
/** Keys that end the playing: Escape, the WASD pan, and the arrows and page keys (year, dial). Not as part of a browser shortcut. */
const TAKE_BACK_KEYS = /^(Escape$|Key[WASD]$|Arrow|Page(Up|Down)$)/;
/** A press on one of these ends it: the map, the camera buttons, the time-of-day dial. */
const TAKE_BACK_TARGETS = 'canvas, #deckgl-wrapper, [data-testid^="camera-"], [aria-label^="Time of day"]';

type Playing = { person: Person; plan: DayPlan; beats: Beat[]; elapsed: number };
type Shown = { person: Person; words: string; hour: number; progress: number; over: boolean };

export type FollowDay = {
  /** Whose day is on, and where they are in it; null when none is. */
  shown: Shown | null;
  start: (person: Person) => void;
  stop: () => void;
  layers: Layer[];
};

export default function useFollowDay({ ctx, camera, turnDial }: {
  ctx: ViewContext;
  camera: Pick<MapCameraState, 'onViewStateChange' | 'lift'>;
  turnDial: (hour: number) => void;
}): FollowDay {
  const [shown, setShown] = useState<Shown | null>(null);
  const [trail, setTrail] = useState<[number, number][]>([]);
  /** Where they are this frame (the camera moves every frame too, so this draws nothing extra). */
  const [here, setHere] = useState<[number, number] | null>(null);
  const playing = useRef<Playing | null>(null);
  const frame = useRef(0);
  const latest = useRef({ view: ctx.view, onGround: ctx.onGround, camera, turnDial });
  latest.current = { view: ctx.view, onGround: ctx.onGround, camera, turnDial };

  const halt = useCallback((over: boolean) => {
    cancelAnimationFrame(frame.current);
    const was = playing.current;
    playing.current = null;
    if (!was) return;
    latest.current.turnDial(wrapHour(momentAt(was.beats, was.elapsed).hour));
    if (over) setShown((s) => (s ? { ...s, over: true } : s));
    else {
      setShown(null);
      setTrail([]);
    }
  }, []);
  const stop = useCallback(() => {
    halt(false);
    setShown(null);
    setTrail([]);
  }, [halt]);

  const start = useCallback((person: Person) => {
    cancelAnimationFrame(frame.current);
    // The day the dial shows: today's plan at noon, so every hour of the playing is of the same day.
    const [lon, lat] = person.position;
    const noon = dialInstant(12, lon, lat);
    const plan = planOf(person, epochHour(noon));
    const beats = dayBeats(plan);
    playing.current = { person, plan, beats, elapsed: 0 };
    const path: [number, number][] = [];
    let last = performance.now();
    let told = -Infinity;
    const tick = (t: number) => {
      const now = playing.current;
      if (!now) return;
      const dt = Math.min(LONGEST_FRAME_S, (t - last) / 1000);
      last = t;
      now.elapsed += dt;
      const { beat, hour } = momentAt(beats, now.elapsed);
      const ms = dialInstant(hour, lon, lat);
      const tell = t - told >= TELL_MS;
      if (tell) {
        told = t;
        setSolarClockAt(ms);
      } else slideSolarClockTo(ms);
      const localHour = localHourAt(ms, lon);
      const at = newestPrint(person.position, person.gait, animClock(), { plan, localHour }, person.lane?.bearing);
      const { view, onGround: raised, camera: cam } = latest.current;
      const pan = 1 - Math.exp(-dt / PAN_EASE_S);
      const zooming = 1 - Math.exp(-dt / ZOOM_EASE_S);
      // The camera rises and sinks with the ground they walk on, or they would slide off centre on a hill.
      const lift = raised ? cam.lift + (drawnGroundZ(at[0], at[1]) - cam.lift) * pan : 0;
      cam.onViewStateChange({
        viewState: {
          longitude: view.longitude + (at[0] - view.longitude) * pan,
          latitude: view.latitude + (at[1] - view.latitude) * pan,
          zoom: view.zoom + (beatZoom(beat, plan, lat) - view.zoom) * zooming,
          pitch: view.pitch ?? 0,
          bearing: view.bearing ?? 0,
          position: [0, 0, lift],
        },
        interactionState: { isPanning: true },
      });
      setHere(at);
      const end = path[path.length - 1];
      if (!end || Math.hypot(at[0] - end[0], at[1] - end[1]) > TRAIL_STEP_DEG) path.push(at);
      if (tell) {
        setTrail([...path]);
        const words = describeState(person, stateAt(plan, localHour), localHour);
        setShown({ person, words, hour: wrapHour(hour), progress: progressAt(beats, now.elapsed), over: false });
      }
      if (now.elapsed >= playSeconds(beats)) halt(true);
      else frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, [halt]);

  // A hand on the map, the camera buttons or the time of day takes them back (a change of year ends it too: overlays/FollowDay.tsx).
  const on = shown !== null && !shown.over;
  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => !(e.metaKey || e.ctrlKey || e.altKey) && TAKE_BACK_KEYS.test(e.code) && stop();
    const hand = (e: Event) => (e.target as Element | null)?.closest?.(TAKE_BACK_TARGETS) && stop();
    // Capture, so the hour is left first and the dial's own key then moves it.
    window.addEventListener('keydown', key, true);
    window.addEventListener('pointerdown', hand, true);
    window.addEventListener('wheel', hand, { capture: true, passive: true });
    return () => {
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('pointerdown', hand, true);
      window.removeEventListener('wheel', hand, true);
    };
  }, [on, stop]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const { onGround, routineEpoch } = ctx;
  const person = shown?.person ?? null;
  // They are drawn on their own as well: on a long walk the camp, and the people drawn with it, fall out of view.
  const themselves = useMemo(() => {
    if (!person) return null;
    const [lon, lat] = person.position;
    return new PeopleLayer({
      id: 'follow-person', data: footprintData([person]), ...routineProps(routineEpoch), pickable: false,
      getPosition: () => [lon, lat, onGround ? drawnGroundZ(lon, lat) : 0],
    });
  }, [person, routineEpoch, onGround]);
  const layers = useMemo(() => {
    if (!themselves || !here) return [];
    const lifted = ([lon, lat]: [number, number]): [number, number, number] => [lon, lat, onGround ? drawnGroundZ(lon, lat) : 0];
    const over = { parameters: OVER_ALL, pickable: false };
    return [
      new PathLayer({
        id: 'follow-trail', data: [[...trail, here]], getPath: (d: [number, number][]) => d.map(lifted), getColor: [...WARM, 110],
        getWidth: 2.5, widthUnits: 'pixels', capRounded: true, jointRounded: true, ...over,
      }),
      themselves,
      new ScatterplotLayer({
        id: 'follow-ring', data: [here], getPosition: lifted, getRadius: RING_PX, radiusUnits: 'pixels',
        filled: false, stroked: true, getLineColor: [...WARM, 230], getLineWidth: 2, lineWidthUnits: 'pixels', ...over,
      }),
    ] as Layer[];
  }, [themselves, here, trail, onGround]);
  return { shown, start, stop, layers };
}
