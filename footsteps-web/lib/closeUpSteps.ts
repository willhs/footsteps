// The steps between the flat map and the 3D close-up: every one there is, what is on screen in it, and what moves it on. One table; the page
// (hooks/useCloseUp.ts), the flat map (hooks/useTerrainLayers.ts) and the 3D ground (layers/Close3DLayer.ts) all follow from it.
//
//   zooming in      flat -> fetching -> building -> covered      (code already here: straight from flat to building)
//   zooming out     any step -> flat, at once; whatever was still loading is dropped with the layer
//   code fails      stays fetching, the flat map whole; coming back in asks again
//   a tile fails    building, or back to it from covered: the flat map stays whole under the hole; coming back in asks again
//   ground's data fails   stays building, the flat map whole; coming back in (or a year with other data) asks again
//   another year    no move: each tile keeps its last mesh until the new one is built
//   another place   no move until every tile of the new view has been answered, then `cover` or `gap`

/** How the flat map is drawn. `whole`: all of it. `under`: all of it, writing no depth, so it hides none of the 3D water below z = 0.
 * `backdrop`: only the Earth's colours, for what lies past the 3D tiles. */
export type FlatMapLook = 'whole' | 'under' | 'backdrop';

export type CloseUpStep = 'flat' | 'fetching' | 'building' | 'covered';

/** `open`, `leave`: the view wants the 3D ground, or not (lib/closeUp.ts `closeUpRules().on`). `code`: the layer's code is in. `cover`: every
 * ground tile in view is drawn. `gap`: every tile in view has been answered, and one of them failed. */
export type CloseUpMove = 'open' | 'leave' | 'code' | 'cover' | 'gap';

type Row = Readonly<{
  /** The 3D ground's layer is mounted: it loads its tiles and draws the ones it has. */
  scene: boolean;
  flatMap: FlatMapLook;
  /** Where each move leads. One that is not named does nothing here, such as a report from a visit that has ended. */
  to: Readonly<Partial<Record<CloseUpMove, CloseUpStep>>>;
}>;

export const CLOSE_UP_STEPS: Readonly<Record<CloseUpStep, Row>> = {
  flat: { scene: false, flatMap: 'whole', to: { open: 'fetching' } },
  fetching: { scene: false, flatMap: 'under', to: { code: 'building', leave: 'flat' } },
  building: { scene: true, flatMap: 'under', to: { cover: 'covered', leave: 'flat' } },
  covered: { scene: true, flatMap: 'backdrop', to: { gap: 'building', leave: 'flat' } },
};

/** The step a move leads to. */
export const moved = (step: CloseUpStep, move: CloseUpMove): CloseUpStep => CLOSE_UP_STEPS[step].to[move] ?? step;

/** The step for what is known at a render: whether the view wants the 3D ground, and whether its code is in. */
export function stepAt(step: CloseUpStep, { wanted, code }: { wanted: boolean; code: boolean }): CloseUpStep {
  const next = moved(step, wanted ? 'open' : 'leave');
  return code ? moved(next, 'code') : next;
}
