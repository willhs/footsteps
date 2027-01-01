// The close-up camera is lifted above sea level by the ground it looks at (`position: [0, 0, lift]`, hooks/useGroundLift.ts). deck.gl's
// MapController grabs the map on the sea-level plane, which then lies far below the drawn ground: at zoom 20 the camera is only ~100 m
// above the ground but, over 500 m hills drawn 1.6x, ~900 m above sea level, so a drag moved the map ~9x further than the cursor.
// This controller grabs the map on the plane the camera looks at (sea level + lift), so the ground under the cursor stays under it while
// dragging and zooming. With no lift (the globe, far out) it leaves everything to MapController.
import { MapController, WebMercatorViewport } from '@deck.gl/core';

type LngLat = number[];
type Pos = [number, number];
type ViewportProps = { position?: number[]; zoom: number; minZoom: number; maxZoom: number };

/** Metres above sea level of the plane the map is grabbed on: the camera's lift, 0 when it is not lifted. */
export function grabHeightM(props: { position?: number[] }): number {
  return props.position?.[2] ?? 0;
}

/** Where on the map a screen pixel falls, on the plane `heightM` above sea level. */
export function lngLatAtHeight(viewport: WebMercatorViewport, pos: Pos, heightM: number): LngLat {
  return viewport.unproject(pos, { targetZ: heightM });
}

/** The view centre that puts `lngLat` (on the plane `heightM` up) under the screen pixel `pos`: deck.gl's panByPosition, off that plane. */
export function panOnPlane(viewport: WebMercatorViewport, lngLat: LngLat, pos: Pos, heightM: number): { longitude: number; latitude: number } {
  const [toX, toY] = viewport.projectFlat([lngLat[0], lngLat[1]]);
  const [fromX, fromY] = viewport.projectFlat(lngLatAtHeight(viewport, pos, heightM) as [number, number]);
  const [cx, cy] = viewport.projectFlat([viewport.longitude, viewport.latitude]);
  const [longitude, latitude] = viewport.unprojectFlat([cx + toX - fromX, cy + toY - fromY]);
  return { longitude, latitude };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// deck.gl does not export MapState, so the grabbing state is made from the class MapController uses.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type StateClass = new (...args: any[]) => any;

function groundState(Base: StateClass): StateClass {
  return class GroundMapState extends Base {
    _unproject(pos?: Pos) {
      const props = this.getViewportProps();
      if (!pos || !grabHeightM(props)) return super._unproject(pos);
      return lngLatAtHeight(this.makeViewport(props), pos, grabHeightM(props));
    }

    pan({ pos, startPos }: { pos: Pos; startPos?: Pos }) {
      if (!grabHeightM(this.getViewportProps())) return super.pan({ pos, startPos });
      const startPanLngLat = this.getState().startPanLngLat || this._unproject(startPos);
      if (!startPanLngLat) return this;
      const props = this.getViewportProps();
      return this._getUpdatedState(panOnPlane(this.makeViewport(props), startPanLngLat, pos, grabHeightM(props)));
    }

    // As MapState.zoom (deck.gl 9.1), keeping the point under the cursor on the lifted plane.
    zoom({ pos, startPos, scale }: { pos: Pos; startPos?: Pos; scale: number }) {
      if (!grabHeightM(this.getViewportProps())) return super.zoom({ pos, startPos, scale });
      let { startZoom, startZoomLngLat } = this.getState();
      if (!startZoomLngLat) {
        startZoom = this.getViewportProps().zoom;
        startZoomLngLat = this._unproject(startPos) || this._unproject(pos);
      }
      if (!startZoomLngLat) return this;
      const props: ViewportProps = this.getViewportProps();
      const zoom = clamp(startZoom + Math.log2(scale), props.minZoom, props.maxZoom);
      const zoomed = this.makeViewport({ ...props, zoom });
      return this._getUpdatedState({ zoom, ...panOnPlane(zoomed, startZoomLngLat, pos, grabHeightM(props)) });
    }
  };
}

export class GroundMapController extends MapController {
  constructor(...args: ConstructorParameters<typeof MapController>) {
    super(...args);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const self = this as any;
    self.ControllerState = groundState(self.ControllerState);
  }
}
