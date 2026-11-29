// The Earth image must stay on screen when the page switches between the flat map and the globe (2026-11-29: tapping
// "Globe view" left only the people's lights on black).
import ViewBitmapLayer from './ViewBitmapLayer';

// The text layer's font renderer ships ES modules only, which Jest does not read; nothing here draws text.
jest.mock('@mapbox/tiny-sdf', () => class {});

const FLAT = {}; // a map viewport has no `resolution`
const GLOBE = { resolution: 10 }; // deck.gl's globe viewport: degrees per mesh cell
const QUAD_VERTICES = 6;
const WORLD: [number, number, number, number] = [-180, -90, 180, 90];

/** A layer as deck.gl runs it, without a GPU: created under `viewport`, then shown under another. */
function mount(viewport: object) {
  const layer = new ViewBitmapLayer({ id: 'earth', bounds: WORLD });
  const vertices = jest.fn();
  Object.assign(layer, {
    context: { viewport },
    state: { model: { setVertexCount: vertices } },
    getAttributeManager: () => ({ invalidate: () => {} }),
    setNeedsRedraw: () => {},
  });
  const run = (oldProps: object, viewportChanged: boolean) => {
    const params = { props: layer.props, oldProps, context: layer.context, changeFlags: { viewportChanged, propsOrDataChanged: !viewportChanged } };
    if (layer.shouldUpdateState(params as never)) layer.updateState(params as never);
  };
  run({}, false);
  return {
    show(next: object) {
      Object.assign(layer, { context: { viewport: next } });
      run(layer.props, true);
    },
    vertexCount: () => vertices.mock.lastCall![0] as number,
    meshBuilds: () => vertices.mock.calls.length,
  };
}

describe('ViewBitmapLayer', () => {
  it('rebuilds the flat quad as a sphere mesh when the view becomes a globe', () => {
    const layer = mount(FLAT);
    expect(layer.vertexCount()).toBe(QUAD_VERTICES);
    layer.show(GLOBE);
    // One quad over the whole world has all its corners on the two poles: nothing to see on a globe.
    expect(layer.vertexCount()).toBeGreaterThan(QUAD_VERTICES);
  });

  it('goes back to a quad on the flat map', () => {
    const layer = mount(GLOBE);
    layer.show(FLAT);
    expect(layer.vertexCount()).toBe(QUAD_VERTICES);
  });

  it('keeps its mesh when only the camera moves', () => {
    const layer = mount(GLOBE);
    layer.show({ ...GLOBE });
    expect(layer.meshBuilds()).toBe(1);
  });
});
