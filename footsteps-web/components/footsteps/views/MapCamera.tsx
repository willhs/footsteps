'use client';

// The map's camera and canvas. `useMapCamera` turns the controller's view into the one deck.gl draws: in the lit close-up the pitch cap is
// raised to the horizon, the far plane follows the haze and the eye is lifted over high ground (lib/mapCamera.ts, hooks/useGroundLift.ts).
// `MapCanvas` is the deck.gl canvas that draws it (docs/ops/close-up-scene.md "Camera lift").
import DeckGL, { type DeckGLProps, type DeckGLRef } from '@deck.gl/react';
import { _GlobeView as GlobeView, MapView, type LayersList } from '@deck.gl/core';
import { HTMLAttributes, MutableRefObject, useCallback, useEffect, useMemo, useRef } from 'react';
import { GroundMapController } from '@/lib/groundController';
import { lonLatAt } from '@/lib/hoverCard';
import type { PixelRatio } from '@/lib/frameRate';
import { prefersReducedMotion } from '@/lib/motion';
import { drawnView, farPlane, keptLift, nextLiftAnchor, type LiftAnchor } from '@/lib/mapCamera';
import { skyBackdrop, type SceneLight } from '@/lib/sky';
import type { CloseUpRules } from '@/lib/closeUp';
import useGroundLift from '../hooks/useGroundLift';
import type { CameraView, MapView as ControllerView } from '../hooks/viewContext';

// Grabs the map on the ground the lifted close-up camera looks at, so a drag keeps the ground under the cursor (lib/groundController.ts).
const CONTROLLER = {
  type: GroundMapController,
  dragPan: true,
  inertia: 300,
  scrollZoom: { speed: 0.02, smooth: true },
  dragRotate: true,
  touchZoom: true,
  touchRotate: true,
  keyboard: false,
};

/** How far from the pointer a pick reaches, CSS pixels. A finger: half the 44 px touch target of Apple's guidelines. */
const MOUSE_PICKING_PX = 8;
const TOUCH_PICKING_PX = 22;

const MAP_NAME = 'Map of where people lived';

/** The window height assumed where there is no window (the static HTML), for the camera distance. */
const NO_WINDOW_HEIGHT_PX = 800;

type Interaction = Record<string, boolean | undefined>;
/** A view change as deck.gl (or a camera button, as a right-drag would) sends it. */
export type CameraChange = { viewState: ControllerView & { position?: number[] }; interactionState?: Interaction };

export type MapCameraState = {
  /** The view deck.gl draws. */
  viewState: CameraView;
  /** For deck.gl and the camera buttons: keeps the lift with a view the map moved, then passes the change on. */
  onViewStateChange: (change: CameraChange) => void;
  /** Drawn metres the camera is lifted by (0 unless the close-up is lit). */
  lift: number;
  /** deck.gl's far-plane multiplier for the map, or undefined for its own. */
  farZMultiplier: number | undefined;
};

/** `view` and `onViewStateChange` are the controller's (useGlobeViewState); `rules` and `rulesAt` the close-up's (useCloseUp). */
export function useMapCamera({
  view,
  onViewStateChange,
  rules,
  rulesAt,
  heightPx,
}: {
  view: ControllerView;
  onViewStateChange: (change: CameraChange) => void;
  rules: CloseUpRules;
  rulesAt: (zoom: number) => CloseUpRules;
  /** The window height, CSS pixels: how far the camera stands back. */
  heightPx: number | undefined;
}): MapCameraState {
  const { onMap, lit } = rules;
  // The close-up never tilts by itself as you zoom (removed 2026-11-28: a tilt that changes with zoom made it hard to zoom onto a
  // group). A right-drag still tilts by hand, up to SKY_MAX_PITCH when lit, so the sky shows once you tilt up to it.
  const pitch = view.pitch ?? 0;
  const ground = useGroundLift(lit, view.longitude, view.latitude, view.zoom, pitch, heightPx ?? NO_WINDOW_HEIGHT_PX);
  const anchor = useRef<LiftAnchor | null>(null);
  const lift = keptLift(lit, ground, anchor.current, view);
  const liftNow = useRef(0);
  liftNow.current = lift;
  const change = useCallback(
    (next: CameraChange) => {
      anchor.current = nextLiftAnchor(next, rulesAt(next.viewState.zoom).lit, anchor.current, liftNow.current);
      onViewStateChange(next);
    },
    [onViewStateChange, rulesAt],
  );
  return { viewState: drawnView(view, { onMap, lit, lift }), onViewStateChange: change, lift, farZMultiplier: farPlane(lit, view, heightPx ?? NO_WINDOW_HEIGHT_PX) };
}

interface MapCanvasProps {
  camera: MapCameraState;
  /** The 3D globe, not the flat map. */
  globe: boolean;
  layers: LayersList;
  /** The close-up's sky light: the sky behind the canvas (lib/sky.ts skyBackdrop); the default is the night gradient. */
  light: SceneLight | null;
  onClick?: DeckGLProps['onClick'];
  /** Called after every frame deck.gl draws (first-load marks). */
  onAfterRender?: () => void;
  /** Pointing with a finger: picks reach as far as a fingertip. */
  touch?: boolean;
  /** Redraw every frame (shader animation, e.g. flickering night lights). */
  animate?: boolean;
  /** The canvas pixel ratio (`?dpr=`, lib/frameRate.ts); the screen's own unless set. */
  pixelRatio?: PixelRatio;
  /** Pointer handlers for the container, e.g. the hover card's. */
  containerProps?: HTMLAttributes<HTMLDivElement>;
  /** Filled with a function that turns container pixels into lon/lat (null off the map). */
  unprojectRef?: MutableRefObject<((x: number, y: number) => [number, number] | null) | null>;
}

export function MapCanvas({
  camera,
  globe,
  layers,
  light,
  onClick,
  onAfterRender,
  animate = false,
  pixelRatio = true,
  touch = false,
  containerProps,
  unprojectRef,
}: MapCanvasProps) {
  const backdrop = light ? skyBackdrop(light, camera.viewState.pitch ?? 0) : undefined;
  // Let deck.gl size its own canvas from the container (it handles DPR and
  // resizes). Passing fixed view sizes and remounting on resize left the
  // drawing buffer stuck at the 600x300 browser default.
  // luma.gl 9.1 bug: CanvasContext.update() records the new size before
  // resize(), and the first resize() no-ops because the GL context isn't
  // ready yet, so the drawing buffer stays at the 300x150 default (600x300
  // at 2x DPR) until the window next resizes. Force one resize once loaded.
  const deckRef = useRef<DeckGLRef>(null);
  const handleLoad = useCallback(() => {
    // To a screen reader the map is one picture with a short name. deck.gl also makes the box round it a Tab stop for keys
    // the map does not use (`keyboard: false`), one with no name.
    const canvas = deckRef.current?.deck?.getCanvas();
    canvas?.setAttribute('role', 'img');
    canvas?.setAttribute('aria-label', MAP_NAME);
    canvas?.parentElement?.removeAttribute('tabindex');
    const ctx = (
      deckRef.current?.deck as unknown as {
        device?: { canvasContext?: { resize: () => void } };
      }
    )?.device?.canvasContext;
    ctx?.resize();
    deckRef.current?.deck?.redraw('initial resize');
  }, []);

  useEffect(() => {
    if (!unprojectRef) return;
    unprojectRef.current = (x, y) => lonLatAt(deckRef.current?.deck?.getViewports()[0], x, y);
  }, [unprojectRef]);

  // The slide on after a drag is decoration (lib/motion.ts).
  const controller = useMemo(() => (prefersReducedMotion() ? { ...CONTROLLER, inertia: 0 } : CONTROLLER), []);
  const globeView = useMemo(() => new GlobeView(), []);
  // `repeat`: the flat map draws the world again either side of the antimeridian, so a view centred near ±180° (Beringia, Fiji)
  // is not black past it. deck.gl draws a copy only where it is on screen, so views away from the antimeridian pay nothing.
  const farZMultiplier = camera.farZMultiplier;
  const mapView = useMemo(() => new MapView({ repeat: true, ...(farZMultiplier ? { farZMultiplier } : {}) }), [farZMultiplier]);

  return (
    <div
      {...containerProps}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
      }}
    >
      <DeckGL
        ref={deckRef}
        _animate={animate}
        useDevicePixels={pixelRatio}
        // Small, moving marks (people) need a forgiving click target.
        pickingRadius={touch ? TOUCH_PICKING_PX : MOUSE_PICKING_PX}
        onLoad={handleLoad}
        views={globe ? globeView : mapView}
        viewState={camera.viewState}
        onViewStateChange={camera.onViewStateChange as DeckGLProps['onViewStateChange']}
        controller={controller}
        layers={layers}
        onClick={onClick}
        onAfterRender={onAfterRender}
        getCursor={() => 'crosshair'}
        width="100%"
        height="100%"
        style={{
          position: 'absolute',
          top: '0px',
          left: '0px',
          background: backdrop ?? (globe ? '#000010' : '#000810'),
        }}
      >
        <div
          style={{
            position: 'absolute',
            width: '100%',
            height: '100%',
            background: backdrop ?? (globe
              ? 'radial-gradient(circle at center, #000020 0%, #000000 100%)'
              : 'radial-gradient(circle at center, #001122 0%, #000000 100%)'),
            zIndex: -1,
          }}
        />
      </DeckGL>
    </div>
  );
}
