// Where the visitor is looking and in what light: the controller's view, the sun, the close-up's rules and ground, the drawn camera, and
// the pointer.
import { useRef } from 'react';
import { CLOSE_UP_STEPS } from '@/lib/closeUpSteps';
import { epochHour } from '@/lib/routine';
import { useCloseUp } from '../hooks/useCloseUp';
import useCloseUpGround from '../hooks/useCloseUpGround';
import useGlobeViewState from '../hooks/useGlobeViewState';
import useGroundWet from '../hooks/useGroundWet';
import useHoverPoint, { type Unproject } from '../hooks/useHoverPoint';
import useSunDial from '../hooks/useSunDial';
import useTerrainLayers from '../hooks/useTerrainLayers';
import { screenSize, type ViewContext } from '../hooks/viewContext';
import { useMapCamera } from '../views/MapCamera';
import type { Page } from './usePage';

export default function useView({ time, year, flags }: Page) {
  const { globe } = flags;
  const { viewState: view, onViewStateChange, isZooming, isPanning } = useGlobeViewState();
  const sun = useSunDial(view);

  // Zoomed in, the close-up: the 3D landscape and what stands on it (hooks/useCloseUp.ts, rules in lib/closeUp.ts). Its camera (the
  // lift, the far plane and zooming onto the ground) is views/MapCamera.tsx.
  const closeUp = useCloseUp({ flags: flags.closeUp, dwellingLook: flags.dwellingLook, zoom: view.zoom, globe, mode: flags.renderMode, year });
  const onGround = closeUp.rules.on;
  const size = screenSize();
  const camera = useMapCamera({ view, onViewStateChange, rules: closeUp.rules, rulesAt: closeUp.rulesAt, heightPx: size?.height });
  // The Earth of each era is the only background (the flat "Plain" fill was removed on 2026-11-28).
  const terrain = useTerrainLayers(time, CLOSE_UP_STEPS[closeUp.step].flatMap, view.zoom);
  // The close-up's ground for the year, and where it is water or ice (lib/worldAt.ts): what stands there is judged by it.
  const ground = useCloseUpGround(time, onGround, terrain.era, closeUp.banks);
  const wet = useGroundWet(ground.world, onGround);
  // The daily routine's plans (lib/routine.ts) are keyed on the hour of the sun clock, so they are rebuilt once an hour, not every tick.
  const routineEpoch = flags.routine ? epochHour(sun.now.getTime()) : null;
  // What every map hook needs to know about the view, built once (hooks/viewContext.ts).
  const ctx: ViewContext = { view, camera: camera.viewState, size, globe, routineEpoch, onGround, wet };

  const unprojectRef = useRef<Unproject | null>(null);
  const { point, touch, bind } = useHoverPoint({ enabled: flags.hover, suspended: isZooming || isPanning, unprojectRef });

  return {
    ctx,
    /** The sun clock and the time-of-day dial (hooks/useSunDial.ts). */
    sun,
    closeUp,
    camera,
    terrain,
    /** The close-up's ground of the year, and its `world`: sea, lakes, ice and rivers. */
    ground,
    /** The land under the pointer, whether pointing is by finger, and what the canvas needs for both. */
    pointer: { point, touch, bind, unprojectRef },
  };
}

export type View = ReturnType<typeof useView>;
