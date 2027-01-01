// The lit close-up (`?sky=0` turns it off): how high to lift the close-up camera so it stands above the ground it looks at (lib/sky.ts cameraLift). Reads one coarse
// (zoom 10, ~150 m pixels) Terrarium tile for the view centre and the point under the camera; a few small cached fetches, nothing per frame.
import { useEffect, useState } from 'react';
import { EXAGGERATION } from '@/lib/close3d';
import { highestNear } from '@/lib/demTiles';
import { cameraDistanceM, cameraLift } from '@/lib/sky';

const LIFT_TILE_ZOOM = 10;
/** Pixels (~150 m each at LIFT_TILE_ZOOM) round a point searched for its highest ground. */
const LIFT_REACH_PX = 2;

/** Highest ground (m) within ~2 pixels (~300 m) of a point, 0 when unknown or under the sea. */
const groundAt = (lon: number, lat: number) => highestNear(lon, lat, LIFT_TILE_ZOOM, LIFT_REACH_PX);

/** Drawn metres to lift the camera, 0 when `on` is false: `full` puts the view centre on the ground as well (a view's starting lift), `min`
 * only keeps the camera clear of the ground under it (all a view the map has moved needs; views/MapCamera.tsx keeps its lift otherwise, so the
 * camera does not jump). Inputs are rounded so panning refetches only when it moves ~1 km. */
export type Lift = { full: number; min: number };
const NO_LIFT: Lift = { full: 0, min: 0 };
export default function useGroundLift(on: boolean, lon: number, lat: number, zoom: number, pitch: number, heightPx: number): Lift {
  const [lift, setLift] = useState<Lift>(NO_LIFT);
  const rLon = Math.round(lon * 100) / 100;
  const rLat = Math.round(lat * 100) / 100;
  const rZoom = Math.round(zoom * 4) / 4;
  const rPitch = Math.round(pitch);
  useEffect(() => {
    if (!on) {
      setLift(NO_LIFT);
      return;
    }
    let live = true;
    const dist = cameraDistanceM(rZoom, rLat, heightPx);
    // The camera stands south of the centre (bearing 0), its ground distance d · sin(pitch) away.
    const camLat = rLat - (dist * Math.sin((rPitch * Math.PI) / 180)) / 110_540;
    Promise.all([groundAt(rLon, rLat), groundAt(rLon, camLat)]).then(([hCentre, hCamera]) => {
      if (live) setLift({ full: cameraLift(hCentre, hCamera, dist, rPitch, EXAGGERATION), min: cameraLift(0, hCamera, dist, rPitch, EXAGGERATION) });
    });
    return () => {
      live = false;
    };
  }, [on, rLon, rLat, rZoom, rPitch, heightPx]);
  return lift;
}
