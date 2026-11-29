import type { UpdateParameters } from '@deck.gl/core';
import { BitmapLayer, type BitmapLayerProps } from '@deck.gl/layers';

/**
 * A BitmapLayer that survives a switch between the flat map and the globe. Use it for every image on the map.
 *
 * deck.gl cuts an image into a mesh to suit the view (one quad on the flat map, a grid of cells on the globe) but only
 * when `bounds` change. The Earth first drawn on the flat map stayed one quad on the globe, whose corners are the two
 * poles: no area, so no Earth. Here the mesh is also rebuilt when the view's mesh resolution changes.
 */
export default class ViewBitmapLayer<ExtraProps extends object = object> extends BitmapLayer<ExtraProps> {
  static layerName = 'ViewBitmapLayer';

  shouldUpdateState(params: UpdateParameters<this>): boolean {
    return super.shouldUpdateState(params) || this.meshIsForAnotherView();
  }

  updateState(params: UpdateParameters<this>) {
    // BitmapLayer rebuilds its mesh when `bounds` differ from the old props': hide the old ones to ask for that.
    const oldProps = this.meshIsForAnotherView()
      ? { ...params.oldProps, bounds: undefined as unknown as BitmapLayerProps['bounds'] }
      : params.oldProps;
    super.updateState({ ...params, oldProps } as UpdateParameters<this>);
    (this.state as { resolution?: number }).resolution = this.context.viewport.resolution;
  }

  private meshIsForAnotherView(): boolean {
    return (this.state as { resolution?: number }).resolution !== this.context.viewport.resolution;
  }
}
