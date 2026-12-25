## [2026-12-25] fix | The sea no longer flashes or goes dark as you zoom in

- **Sea colour.** At zoom 7.5 the 3D ground replaced the flat map in one step, and the sea went from near-black to pale blue. It now keeps
  the flat map's dark navy at every zoom (Will's choice); haze over land comes in from zoom 7.5 to 11.5 ([close-up scene](ops/close-up-scene.md)).
- **Blue to teal.** From tile zoom 11 the elevation tiles have no sea floor, so at zoom 10.5 the open sea turned to shallow teal, and an Ice Age sea to
  land. The depths now come from the zoom 10 tile.
- **Ground below today's sea.** From zoom 11 the camera's far plane cut off ground lower than about 1% of its height, so Ice Age seas and bared
  shelves were a dark blur. It now reaches the lowest ground on Earth.
- **Dark blur.** The flat map keeps its detail until the 3D ground covers the view, instead of leaving a dark grey blur while that loads.
- **Flicker.** A new ground tile now waits for its mesh before it replaces the coarser one, so no frame is left with a hole.
- **Black coasts.** Capes and small islands took the sea's colour from the ~20 km Earth images; they now take the land's beside them.
- **Sea up close.** No cloud shadows or paler shallows on the water, only faint ripples, glint and foam, and centimetre ripples in the elevation
  tiles' sea fill count as sea.
