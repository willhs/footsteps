---
id: ops-close-up-scene
datasets: [hyde, krapp, beyer, terrain-tiles, natural-earth, dplace, phylacine]
type: ops
purpose: "How the close-up 3D ground is drawn and what sits on it (biome surface detail, weather, sky light, trees, fields and paths, rivers, hearth smoke and night firelight; all on by default): what is measured, modelled and imagined, how to check it"
---

# Close-up scene: the 3D ground

From zoom 8 on the flat map the ground is drawn as a 3D landscape (`footsteps-web/components/footsteps/layers/Close3DLayer.ts`,
`lib/close3d.ts`). On by default; `?close3d=0` keeps the map flat. Since 2026-11-24 it is seen from straight above at every zoom (a
right-drag still tilts it by hand): the tilt that grew with zoom made zooming onto a group hard (Will). The tilt-with-zoom (`?tilt=1`,
`pitchForZoom`) and its zoom controller were removed on 2026-11-28 and their code deleted (2026-12-09).

**Where it is put together** (since 2026-11-29). `footsteps-web/lib/closeUp.ts` holds the rules: which flags and which view switch on
the ground, the sky's light, homes, fields and hearths, and what stands on the ground (dwellings, tree clearings).
`components/footsteps/hooks/useCloseUp.ts` builds the one `Close3DLayer` with all of it: `useCloseUp` (before the people are built, and
saying what `useGridLayer` must build) and `useCloseUpScene` (the finished background, shaded by night). The year's ground, past water
and ice come from `hooks/useCloseUpGround.ts`; the flat Earth under it from `hooks/useTerrainLayers.ts`. A new thing on the ground goes
in these, not as a clone of the layer elsewhere. `Close3DLayer` itself only loads the elevation tiles (`lib/demTiles.ts`) and meshes the
ground; what stands or lies on a tile (rivers, trees, fields, dwellings) is a `TileFeature` (`layers/close3d/tileFeature.ts`: its own
triggers, per-tile build cached under its own key, and sublayers) over one shared context (world, ground, light, weather, view), listed in
draw order in `layers/close3d/features.ts`. A new feature is added there, with no new prop or key on the layer. The camera (lift, far plane, pitch cap) is `views/MapCamera.tsx` (`useMapCamera`, pure rules in `lib/mapCamera.ts`); smoke is its own top-level
layer (`hooks/useSmokeLayer.ts`).

What "How we know this" lists as imagined "close in" is built from the same `closeUpRules` answer that decides what is drawn
(`lib/close3dNote.ts`), so it names a layer only where the zoom, the year, `?mode=` and `?settlements=` let it be drawn. It does not
know about the place: herds are still named where no herd animal had arrived, and fields where there is no cropland.

With the sky's light the camera is lifted (deck.gl `position[2]`) so it stands above the ground. A view the map has moved keeps the lift it was
moved with, so the camera never jumps: before 2026-11-24 a new lift was worked out for each new centre and zoom, which moved the camera and
slid the whole view by up to a few hundred pixels over mountains (the Alps at zoom 12-13: 4.8-6.3 km). (A re-description of the view on
the ground after the map stopped, `views/liftAnchor.ts`, only ran with the tilt-with-zoom and was deleted with it.)
`hooks/useGroundLift.ts` still gives the starting lift for a view set from the URL, and raises the camera whenever it would
stand less than its clearance above the ground under it (that one move is visible).
Drags and zooms grab the map on the lifted plane, not sea level (`lib/groundController.ts`, used by `views/MapCamera.tsx` `MapCanvas`): deck.gl's
MapController grabs at sea level, so over hills at zoom 20 (camera ~100 m above ground, ~900 m above sea level) a drag moved the map
~9x further than the cursor (fixed 2026-12-10).

| Part | Source | Label |
|---|---|---|
| Relief | AWS Terrarium elevation tiles, drawn 1.6 times taller | measured |
| Water | flat at the year's sea level (`lib/climate.ts`) | modelled |
| Lake Mega-Chad (-9550…-3050 only) | a second water plane at 329 m on the DEM's own datum, where the shared basin-connected mask says lake and the ground is below it ([past water](past-water.md)) | modelled, experimental |
| Ground colour | the year's Earth image (`terrain_image.py`) with a baked hillshade, sand shore, rock, snow | modelled |
| Biome under each spot | Krapp2021 biome per 0.5° cell, Beyer climate ([habitat-lookup](habitat-lookup.md)) | modelled |
| Trees (`?trees=0` off) | camera-facing sprites by biome, [Trees](#trees) | imagined |
| Surface detail (`?ground=0` off) | procedural pattern in the fragment shader, below | imagined |
| Weather (`?weather=0` off) | cloud shadows and gusts in the same shader; cover from the place's modelled rainfall, [Weather](#weather) | rainfall modelled, the weather imagined |
| Fields, gardens, corrals, grazed grass, paths (`?fields=0` off) | farmed area from HYDE cropland, layout invented, below | imagined (extent modelled) |

## Going in and coming back out (2026-12-27, task 0039)

Every step between the flat map and the close-up is one row of `CLOSE_UP_STEPS` in `footsteps-web/lib/closeUpSteps.ts`: what is on screen and
which moves lead where. `useCloseUp` keeps the step; the flat map (`useTerrainLayers`) and the 3D ground (`Close3DLayer`) follow from it.

| Step | On screen | Moves on when | Moves back when |
|---|---|---|---|
| `flat` | the whole flat map | the view wants the 3D ground (zoom 7.5, flat map, flag on) | |
| `fetching` | the whole flat map | the layer's code is in | the view leaves |
| `building` | the whole flat map, 3D tiles arriving over it | every ground tile in view is drawn | the view leaves |
| `covered` | the 3D ground, the Earth's plain colours past it | | a tile in view failed (to `building`), or the view leaves |

- **Zooming back half way**: `flat` at once from any step. The layer goes, its tile requests are dropped, and nothing of it asks for another frame.
- **Something fails to load** (code, a tile, the year's data): the flat map stays whole. Zooming out and in again asks again.
- **Another year**: no move; each tile keeps its last mesh until the new one is built. **Another place**: no move until every tile there has been
  answered, so a pan off the loaded ground shows the plain backdrop for a moment.

deck.gl does not tell a layer's late callbacks that it is gone (`internalState` is never cleared), so `Close3DLayer` keeps `state.gone` itself:
ask that in anything that comes back after a frame or a load. Until 2026-12-27 it asked `internalState`, and each visit left half way kept a
frame loop running for the life of the page. `node scripts/verify-close-up-visits.mjs` goes in and out ten times, settled, half way and fast,
and with every tile failing, and checks loops and graphics memory. It makes up its own data, so it runs anywhere.

## How the ground streams in (2026-11-21, task 0009)

- **Tiles one zoom coarser, same vertices.** The elevation `TileLayer` uses `zoomOffset: -1` and each tile is meshed every
  `MESH_STEP` = 2 pixels (`lib/close3d.ts`), so a vertex is ~300 m apart at 46°N and zoom 10, as before (z11 tiles every 4 pixels),
  from a quarter of the requests. AWS S3 serves the tiles over HTTP/1.1, six at a time, so the request count is what the
  cold time follows (tilted zoom 10: ~110 tiles before, ~35-40 now).
- **Far tiles coarser** (`lib/demLod.ts`, `DemTileset` in `Close3DLayer.ts`): four siblings become their parent while the parent
  is no wider on screen than a tile at the screen centre, so the far ground never has fewer vertices per screen pixel than the
  middle. At the close-up's 55° few tiles qualify; it matters when the view reaches further.
- **Skirts**: every tile mesh has its edge hung down by 1% of its width, so neighbours of different zooms (and the one-pixel step
  between same-zoom neighbours) leave no crack to see the flat map through.
- **Requests start at once.** `Close3DLayer` is mounted as soon as the close-up is on; it fetches heights while the era images and
  the habitat lookup decode and draws the ground once both are in. The colour pyramid's tile for each ground tile is fetched in the
  same `getTileData` when `?terrain_tiles=1` is in the URL.
- **A frame's worth of meshing per frame.** Tiles that arrive together are meshed at most ~8 ms per frame; the rest wait a frame
  (the flat map shows under them meanwhile). A mesh is built once per tile and year and reused while the camera moves.
- The year's ground (`makeGround`) is in `lib/eraGround.ts`: the colour of one point (`pointColour`), the photo's weights with one cache per ground
  tile (`photoWeights`), and biome, temperature and rain (`habitatLookups`). Era colours do not join up at the 180 degree line (a test says so).
- The flat colour pyramid is not drawn while the close-up is on (its tiles would be hidden under the 3D ground).

## `?ground=1`: the biome painted on the ground

Off by default until Will has looked at it on prod. The "3D:" note under the year then reads "3D: ground measured, surface imagined"
(`close3dNote` in `lib/close3dNote.ts`; its hover text says the biome is modelled and the pattern imagined).
No new download: everything is noise computed in the shader.

**Data shape.** Each ground vertex carries a `Cover` (`coverFor` in `lib/close3d.ts`) in the mesh's `texCoords`: two numbers that
the GPU interpolates, so both are smooth axes, never a class id.

- `dryCold`: 0 desert sand, 1 grass, 2 ice or snow. Grass sits in the middle, so a blend across a biome edge passes through a
  natural neighbour.
- `layer`: below -0.75 open water (no detail), -0.5 wet low ground, 0 bare of trees, up to 1 closed tree canopy. The numbers and the
  shoreline threshold are defined once in `lib/groundCover.ts`, whose shader module the ground and sky shaders read.

| Biome (Krapp code) | Cover |
|---|---|
| 1-11 forests, 15 woodland | grass underlay, `layer` = the biome's tree share from `VEGETATION` (0.55-0.95 for forests) |
| 12, 16-18 savanna, parkland | few crowns (0.16-0.3) |
| 13-14 shrubland | 0.2 |
| 19-20 grassland, 22-26 tundra | grass, no crowns |
| 21 desert, 27 barren | sand |
| 28 land ice, or ground above the snow line | ice |
| low (under 5 m above the year's sea; desert under 3 m), flat (under 0.006 m/m) land | wet: reeds and pools, no trees |
| steeper than about 0.5 m/m (shader, from the mesh normal) | rock strata over any of the above |

Wet ground is a geometry rule: the elevation tiles carry no rivers, so a marsh shows only where land is low and flat (Mesopotamia,
Dutch coast, deltas), not along a river in higher ground.

**Shader** (`layers/groundDetail.ts`, a deck.gl `LayerExtension` injected into the ground `SimpleMeshLayer`): grass tone patches, grain
and clumps; a lumpy canopy (crowns where noise is high, dark gaps between; sparse crowns for savanna); sand megadunes, dunes,
ripples and grain (the 1800 m and 320 m dune stripes fade out by ~110 and ~48 m per pixel, sooner than the other patterns, so the desert at zoom 9 is not ruled with kilometre-wide corrugation: Nile 3000 BCE, 2026-12-06); ice streaks, cooler tone and a net of cracks; reed-olive wet ground with dark pools; banded rock on steep slopes.

**Size follows the pixel.** A pixel at close-up zoom is 20-80 m, far bigger than a tuft or a crown. Every pattern is noise on the
ground's metres with a nominal size (a crown is ~14 m), but its lattice never drops below about 3 pixels: it grows with the pixel size and
cross-fades between doublings, so the texture stays visible and does not shimmer. Dunes, ripples and cracks fade out when
their wavelength falls under a few pixels. The pattern is anchored to the ground (it does not slide when you pan) but changes
look as you zoom. It is a texture, not a map of trees.

**Cost.** One fragment shader, no texture or tile. Noise is evaluated only for the families present at a pixel. Measured 2026-11-21
(production build, headed Chromium on an Apple GPU, 1440 × 900, camera wiggling, frame limit lifted; Amazon and Sahara three runs each,
the other scenes one): mean 19.9 fps off and 21.6 on at zoom 10, 15.8 off and 15.3 on at zoom 12, over nine runs each. Single runs
ranged from 10 to 48 fps either way, so the shader's cost is inside the noise: the frame is limited by the page's CPU work (settlements,
tile meshes), not by this shader.

## Sky: light from the sun clock, haze into a sky, moving water (2026-11-24, task 0015)

On by default since 2026-11-28 (`?sky=0` off; where this page says `?sky=1` or "the flag", it means on). The "3D:" note reads "3D: ground measured, light imagined" (its hover text:
the sun stands where the local sun clock puts it; the light's colour, haze, sky and moving water are imagined presentation).

| Part | How | Code |
|---|---|---|
| Sun | the local sun clock (`lib/sunTime.ts`, `lib/solarClock.ts`: `?utc=`, `?warp=`, frozen by `?still=1`) at the view centre (rounded to 0.1°) gives a unit vector east-north-up | `lib/sky.ts` `sunVector`, `sceneLight` |
| Light colours | one table over the sun's altitude (−90…90°): direct light, sky fill (ambient), zenith and horizon colour, glint strength, interpolated. Low sun warm, night a moon opposite the sun 35° up with a blue-grey floor so the hearths carry the scene | `lib/sky.ts` `KEYS` |
| Relief light | the mesh is built without the baked hillshade (`buildTerrainMesh(..., lit)`); the shader lights it: `albedo × (0.7 ambient + 0.8 direct × max(n·sun, 0))`, then a little more saturation | `layers/skyLight.ts` |
| Haze | `1 − exp(−d / 60 km)` in the horizon colour, ramped to full between 55% and 97% of deck.gl's far clipping plane depth (read from the projection matrix), so the ground meets the sky with no edge | `layers/skyLight.ts` |
| Draw distance | the far plane at 5 camera distances (`SKY_FAR_DISTANCES`; deck.gl's own is 10 once the horizon is in frame), set per tilt as the MapView's `farZMultiplier`; the haze ramp follows it. It also culls tiles: Rome 1000 BCE at zoom 12, 1728 × 1080 @2x, 112 elevation tiles instead of 138, 59 fps panning instead of 53 (2026-11-24, one run each) | `lib/sky.ts` `farMultiplier`, `lib/mapCamera.ts` `farPlane` |
| Haze | `1 − exp(−d · density / 45 km)`, density the air's mean along the line of sight (thinning over 8 km of height), so zooming out does not fog the view: before 2026-11-24 it counted distance only (`1 − exp(−d / 60 km)`) and whited the view out from zoom ~11.5 down (the camera is ~150 km from the ground at zoom 9, nearly all through thin air). The fade into the sky at the far plane applies only where the far plane cuts the ground short of the screen's top (`farFade`) | `layers/skyLight.ts` |
| Low ground | looking down, the far plane reaches 430 m below today's sea (the Dead Sea; the Ice Age sea stood ~130 m down). deck.gl's own stops 1% past sea level, which cut that ground off from zoom ~11 (until 2026-12-25) | `lib/mapCamera.ts` `farPlane` |
| Sky | a CSS gradient behind the deck canvas (zenith → horizon colour at the horizon row): it shows wherever nothing is drawn, above the horizon and past the far plane | `lib/sky.ts` `skyBackdrop`, `views/MapCamera.tsx` `MapCanvas` |
| Tilt | by hand only (right-drag). 55° is 16.6° short of the horizon (deck.gl's 36.9° field of view), so with the sky the cap is raised to 80° (`SKY_MAX_PITCH`); at 74° (`SKY_PITCH`) the horizon sits ~7% below the top | `lib/sky.ts` |
| Camera lift | deck.gl measures the camera from sea level; at 74° and zoom 13 it is ~2.2 km up, inside the Alps' drawn (×1.6) summits. The flag lifts the whole camera (`viewState.position[2]`) to the drawn ground height at the view centre, or more if the ground under the camera needs it, from one zoom-10 Terrarium tile; the elevation `TileLayer` gets the same height as `zRange` so it picks the foreground tiles | `hooks/useGroundLift.ts`, `lib/sky.ts` `cameraLift`, `Close3DLayer` `groundTop` |
| Things on the ground | rivers, fields, trees and shelters take the same light and haze (`SkyTint`): their daylight colours times the light on flat ground now over noon's (`lib/sky.ts` `overlayTint`, 1 by day, moonlit blue at night), then the ground's distance haze. Before 2026-11-28 they stayed noon-bright over a night-dark ground and stood out unhazed at the horizon; the painted ground under grazed land (`land-paint`) takes the ground's own extensions | `layers/skyLight.ts` `SkyTint`, `Close3DLayer.ts` |
| Arrival | the 3D ground replaces the flat map in one step at zoom 7.5. The sea keeps the flat map's dark navy at every zoom (`lib/eraGround.ts` `FLAT_SEA`; Will's choice, 2026-12-26). The haze over land, and the ripples, glint and foam, come in by zoom 11.5 (`closeUpLook`). The flat map keeps its colour tiles and relief under it until every ground tile in view is meshed (the `covered` step, [above](#going-in-and-coming-back-out-2026-12-27-task-0039)), and its sea is hazed as the water is (`SkyBackdrop`), so a tile still loading is not a patch in the sea. Before 2026-12-25 the sea flashed from near-black through a dark grey blur to pale blue in that one step | `lib/sky.ts` `closeUpLook`, `layers/skyLight.ts`, `hooks/useCloseUp.ts`, `hooks/useTerrainLayers.ts` |
| Land by the sea | the Earth images are ~20 km a pixel, so capes and small islands are sea pixels in them and were drawn near-black. The sea of the images is filled with the land colours beside it (lakes are kept) before the ground reads them | `lib/landColours.ts` |
| Water | wherever the mesh's cover layer says open water (sea, `?pastwater=1` lakes; `?ice=1` has no meltwater of its own, so water by the ice is sea or a past-water lake): the flat map's dark navy, dimmed at night, whatever the depth. On it two drifting noise layers as ripples (lattice ≥ 4 px so they do not shimmer) that lighten and darken it equally, the sky's reflection at grazing angles only, a faint glint toward the sun or moon, and a broken foam line where the layer crosses the shoreline (−0.75), pulsing with the shader clock. The haze leaves out the air straight below the camera over water, so only the far sea of a tilted view pales | `layers/skyLight.ts` |
| Sea with no bathymetry | from tile zoom 11 Terrarium is 0 m over most seas (the Atlantic, the Aegean, Java; not the English Channel). The depths of the zoom 10 tile are put back as each tile loads (2026-12-25): before, the sea turned from blue to shallow teal at view zoom ~10.5, and an Ice Age sea turned to land. Where that tile fails, a patch within 0.1 m of 0 that reaches the tile edge (or is large) counts as sea while the sea level is within 2 m of today's, lit or not (so with `?sky=0` too), and for where plants and trees may stand | `lib/demTiles.ts` `fetchGroundHeights`, `lib/worldAt.ts` `tileWater` |

The light changes with the sun clock (every 20 s, or every second with `?utc=`/`?warp=`); the water moves with the shader clock, which
`?still=1` stops. Flag off: the mesh, tilt, camera and backdrop are exactly as before (`pnpm visual` passes, 2026-11-24).

**Look.** `node footsteps-web/scripts/sky-shots.mjs [--scenes ids] [--query k=v] [--only on|off] [--moving]` (after `pnpm build`) takes
flag-off and flag-on shots of Nile 3000 BCE z14 at midday, dusk and night, the Bay of Naples 100 CE z13 morning and evening, Alps
1000 BCE z13 morning and Doggerland 10,000 BCE z12, all `?still=1`.

**Cost.** `node footsteps-web/scripts/terrain-bench.mjs --scenes nile,alps --zooms 14 --modes 3d [--query sky=1]` (`--zooms` now takes
zooms outside the default list). 2026-11-24, headless, on a Mac with a 1-minute load average of 33-42 from other jobs: pan fps
(cold/warm) flag off Nile 28.4/27.5, Alps 28.1/29.6; flag on Nile 32.2/28.2, Alps 26.8/28.6. The flag's cost is inside the noise of
a loaded machine; neither reaches 45 fps under that load. A second pair at load ~8 (01:00) gave 12.1-13.0 off and 11.8-13.4 on, every run
with the same 133 ms p95 frame: headless frames were throttled to ~7.5 Hz (display asleep), so it again shows no difference and no
absolute number. Re-measure on a quiet, awake machine (headed: `HEADED=1`) before Will's review. Cold time to detail is
longer with the flag (Nile 1.6 s vs 0.65 s, Alps 2.5 s vs 0.9 s): the steeper view reaches ~10× further and needs more tiles.

**Limits.** One light for the whole view. No shadows cast by relief, clouds, stars or moon phases. People, fires, shelters and the
flat map are not lit or hazed. Where the ground lies below sea level (Doggerland), a one-pixel line of the flat era image can show at
the horizon (the era images stay drawn under the close-up as its stand-in while the ground decodes). The glint is toward the sun, and
the camera always looks north, so in the northern hemisphere it is only in frame with the sun low in the north-east or north-west.
The steeper tilt shows people and shelters more foreshortened.

## Check it

```bash
pnpm --dir footsteps-web build && python3 -m http.server -d footsteps-web/out 4600   # needs public/grid, terrain, habitat
node footsteps-web/scripts/measure-ground.mjs http://localhost:4600 /tmp/ground-out
```

It loads five scenes (Amazon 1000 CE, Sahara 1000 CE, Mongolian steppe 0 CE, Scandinavia 20,000 BCE, Mesopotamia 3000 BCE) at zoom
10 and 12, with and without `?ground=1`, saves the pairs and prints fps per run. It needs a headed browser (headless Chromium
throttles animation frames). Frame rate is limited by the page's CPU work as much as by the GPU, so repeat runs and compare means.

## Weather

On by default since 2026-11-28 (`?weather=0` off). Works with or without the surface detail. The "3D:" note adds "weather imagined"
("3D: ground measured, weather imagined"; "surface and weather imagined" with both), and its hover text says what is modelled and what is not.

**What it draws** (the same fragment shader, `layers/groundDetail.ts`; no new geometry, no texture, no tile):

1. **Cloud shadows**: soft patches (noise lattice ~1.1 km, coarsened to 3 pixels like the other patterns) that darken and cool the ground, over land and
   water alike, drifting along the wind. The more of them, the cloudier the place.
2. **Wind in the grass**: grass, reeds and crops (the green axis of `Cover`, open or wet, thinned by tree cover) brighten and dim as gusts
   travel through (patches ~90 m and up). Close-in ripples 13 m apart used to run with the wind inside the gusts. They were removed on 2026-11-28 because at zoom 16 they read as stripes sliding across the screen.
   There is no crop class in `Cover`: crops are the era image's farmland colour on the grass axis, so they sway like grass.

**Data shape** (`lib/weather.ts`, tested in `weather.test.ts`):

- `Weather = { cover, wind }` for a place. `cover` (0..1, the share of ground in cloud shadow) is `cloudCover(precipMm)`: `0.05 + 0.8 (1 − e^(−mm/700))`,
  so 34 mm (the Nile at 3000 BCE) gives 0.09, 849 mm (the Pampas at 1500 CE) 0.61, 708 mm (central England at 1000 CE) 0.56, 3,000 mm 0.84; a cell with no climate value gets 0.3.
  The rainfall is the hover card's Beyer BIO12 for the year's Krapp step, read from the habitat image (`Ground.precipAt`, `lib/eraGround.ts`).
  `wind` is a unit vector from the latitude (`windToward`): the planetary belts, easterly trades to 30°, westerlies peaking at 60°, polar easterlies beyond 75°.
  It is not a wind record. (The dunes and ice streaks in `?ground=1` keep their own fixed direction; that is left as it was so `?ground=1` does not change.)
- The place is the one at the screen centre, set by `Close3DLayer.renderLayers` on every view change and read by every ground tile each frame
  (`weatherRef`), so a pan rebuilds no mesh. One cover across the whole screen means no seam at a 0.5° cell edge or a tile edge; panning across one eases cover at 0.25/s.
- `WeatherClock`: the cover eased to the target and the distance the cloud and gust patterns have travelled, summed frame by frame in float64
  (`advanceWeather`), so a wind that bends as you pan bends the drift from then on instead of shoving the pattern, and the shader never sees a large time.
  Time-lapse: the clouds drift at 60 m/s (real clouds ~8 m/s are a few pixels a minute at this zoom) and gusts at 90 m/s; zoom 14 is then ~12 pixels a second.
- `?still=1` (`lib/still.ts`) freezes it: the target cover at once, drift 0, so the same scene gives the same pixels.
- The ground mesh carries `Cover` (the wind needs it) with `?weather=1` alone, built with its per-vertex mottling kept (`buildTerrainMesh`'s `paints` argument), so with
  the weather on and `?ground=1` off the ground looks as it did and only the weather is added. With neither flag no extension is attached and no pixel changes.

**Imagined.** Only the rainfall that sets the cover is data. The clouds' shapes, speed, the wind direction and the gusts are drawn by a formula; there is no weather record for any year.

**Checked** (2026-11-24, production build, real data, headed Chromium on an Apple GPU, 1280 × 800; `node footsteps-web/scripts/weather-shots.mjs --fps`):

| Scene (zoom 13) | Place's rainfall → cover (Beyer, read from the habitat image) | What the shots show |
|---|---|---|
| Nile 3000 BCE | 34 mm → 0.09; 25.7°N, trades | a few small shadows; most of the ground is clear |
| Britain 1000 CE | 708 mm → 0.56; 52.2°N, westerlies | broad shadows over about half the ground |
| Pampas 1500 CE | 849 mm → 0.61; 35.5°S, westerlies | broad shadows, gusts in the grass (clearer at zoom 16 and with `?ground=1`) |

Each has `_off`, `_on` (both `?still=1`), `_on_ground` (with `?ground=1`) and a 4-frame sequence 3 s apart (`_seq_0..3`); 9-41% of the pixels differ between the first and last frame.
The Pampas at zoom 16 is `pampas-1500ce-z16_*`. Flag off: `pnpm visual` passes all ten scenes (0-577 differing pixels of 1,024,000, none over the limit of 1,024; the same noise a scene with no 3D at all shows).

**Cost** (frames per second while the camera wiggles at zoom 14, three runs per scene and variant, frame limit lifted; mean over the three scenes):

| | off | `?weather=1` | `?ground=1` | `?ground=1&weather=1` |
|---|---|---|---|---|
| Nile | 138 | 134 | 165 | 127 |
| Britain | 46 | 112 | 133 | 104 |
| Pampas | 64 | 56 | 87 | 90 |

Single runs range from 19 to 188 fps within one cell, and the "off" runs came first in each scene, so tiles were still warming (Britain's 46), so the runs do not separate the
cost from the noise: on the Nile and the Pampas, where the off run is not obviously cold, the weather alone is 3% and 13% slower. The shader adds three fbm lookups per pixel (nine value-noise taps) and, like `?ground=1`, no
texture or tile; the frame is limited by the page's CPU work, not the shader. Run `weather-shots.mjs --fps` on a quiet machine to compare.

## Limits

- The pattern is the same formula everywhere a family applies: two forests with the same biome look alike up to the noise.
  Conifer and broadleaf crowns are not told apart; savanna is single crowns.
- Biome borders follow the 0.5° cells, so a change of cover is a sharp line.
- The relief colour and baked hillshade are unchanged; the shader multiplies and tints them.
- Globe view is not supported (the shader reads mesh offsets as degrees); the close-up is flat-map only.

## Fields, gardens and paths

On by default since 2026-11-28 (`?fields=0` off; built 2026-11-24, task 0016). Around each group in view the close-up draws what its way of
life did to the land, draped on the 3D ground: the "3D:" note then reads "3D: ground measured, fields and paths imagined", and its hover text
says what is modelled and what is invented. Needs the settlement model and the close-up 3D (like `?shelters=1`; nothing on `?close3d=0`).

| What | Rule | Label |
|---|---|---|
| Farmed area of a village | HYDE cropland of its 5′ cell (`/grid/landuse_{year}.png`, the image the ways of life come from) × the group's share of the cell's people; at least 0.5 ha per villager (`SUBSISTENCE_M2_PER_PERSON`) | modelled (HYDE), floor imagined |
| How far out | packed round the village, as far as 60 % of the ring holds that area, never past 2 km; intensity falls off as 1 - (d/R)² | radius cited (Chisholm 1962; Vita-Finzi & Higgs 1970), layout imagined |
| Plots | 150 m blocks on a grid turned per village, each split into 1-3 strips with balks between, corners jittered; 20 % fallow, 10 % pasture | imagined |
| Crop colour | one of the crops the food table has round the 5° cell at the era (staples favoured): ripening cereals gold, paddies bright green, maize and roots dark green | crops modelled (food.md), colour imagined |
| Terraces | farmland on a slope of 8-25° (the close-up's own Terrarium heights) becomes three beds along the contour; steeper is not farmed | imagined |
| Kitchen gardens | one beside each of a village's first households (households.ts, where its houses stand) | imagined |
| Towns and cities | gardens among the roofs, then a ring of fields beyond the last roof from the town's cell cropland | imagined |
| Herding camps | grazed, paler grass out to 200 m + 600 m × the cell's grazing share, painted into the ground's colours; a corral ring by the camp | imagined |
| Foragers | nothing planted: a trodden clearing round the hearths | imagined |
| Paths | a worn track between villages and towns, to the nearest one or two within 4 km. Camps get none (the invented track to water was dropped 2026-11-28: it read as a symbol, not a place) | imagined |

Two neighbouring villages split the land between them (each strip belongs to the nearer village), so their fields never lie on top of each
other. Nothing is draped where the ground is sea, past water (`?pastwater=1`) or ice (`?ice=1`).

**How it is built.** `components/footsteps/layers/fields.ts` turns the groups in view (`useGridLayer`'s `inView`, the list the shelters use,
built once per snapped view box) into a flat list of ground quads (`LandPatch`), seeded per group like households; each site's patches are
cached by its inputs and its neighbours, so a pan rebuilds only the sites whose neighbourhood changed. Each rule has one owner: `fields.ts`
where land goes and how much, `fieldShapes.ts` the shape of blocks, clearings, rings, tracks and lanes, `fieldCrops.ts` what grows and every
colour. `hooks/useLand.ts` reads the inputs (a window of the 5′ land-use image, the people per cell from the year's grid, the food table).
`layers/fieldsDrape.ts`
drapes them per elevation tile, once per tile and patch set under the close-up's frame budget: each patch is cut into pieces a ground cell
across, whose corners sit on the highest corner of the cell under them (so no piece dips under the ground) a few metres up; washes (grazed
grass) are painted into the ground mesh's own vertex colours and drawn as a second copy of the ground, so they follow every fold.

**Depth: the ground never takes a polygon offset** (2026-11-29, `GROUND_OFFSET` in `Close3DLayer.ts`). deck.gl's default pulls each layer
forward by its place in the layer list (`[0, -layerIndex * 100]`), and a layer's own `parameters.depthBias` *replaces* that offset
(luma.gl calls `gl.polygonOffset`). So a later tile's ground was pulled ~100 units per layer in front of the draped fields (`depthBias: -2`)
and the shadows (`-4`), a few metres of depth at zoom 13. Each tile's tree layers pushed the grounds further down the list, which is why the
fields at flat Memphis showed with `trees=0` and not with trees on. It was not only Memphis: at Rome (1000 BCE, zoom 14) the fields had
ragged holes, and the river at Memphis drew broken. With the ground fixed at `[0, 0]`, anything on it with deck's default or a negative
bias is in front, however many layers are in view.
Pinned by `layers/closeUpDepth.test.ts`: a new close-up sublayer must stay in front of every ground tile.

**How a patch looks close in** (2026-11-28, `FieldDetail` in `layers/groundDetail.ts`): each draped piece carries metres along and
across its patch and to its far sides, and the patch's kind (`fieldsDrape.ts` `DrapedMesh`, `FIELD_KIND`; texCoords and the otherwise
unused normals, since the shapes are lit flat). The fragment shader draws uneven growth and grain on every patch, crop rows ~2.2 m apart
and strips 8-14 m wide on fields, weeds on fallow, tussocks on pasture, beds in gardens, a paler worn middle on tracks, and a grassy verge
round the edge (never under about a pixel). Patterns finer than a few pixels fade out (`gFade`). With `?weather=1` the gusts run through
crops and pasture and the cloud shadows fall on the fields as on the ground; with `?sky=1` they take the sky's light and haze (`SkyTint`).
Before, every patch was one flat colour, which read as paper cut-outs from zoom 15 in. All imagined.

**Cost.** Measured 2026-11-24 (production build, headed Chromium on Apple M5 Pro, 1440 × 900, pan and wheel for ~5 s,
`CLOSE=lat,lon,year [QUERY=fields=1] HEADED=1 node footsteps-web/scripts/measure-view.mjs --serve <dir>`):

| Scene | z13 off / on | z14 off / on | z15 off / on | longest task off / on |
|---|---|---|---|---|
| Meseta 1000 CE (41.6, -4.75) | 108 / 100 | 113 / 101 | 114 / 109 | 73 / 83 ms |
| Nile 3000 BCE (29.85, 31.25) | 112 / 82 | 111 / 110 | 109 / 112 | 81 / 98 ms |
| Rome 100 CE (41.9, 12.5) | 117 / 87 | 115 / 102 | 102 / 104 | 192 / 105 ms |
| Mongolia 1000 CE (49.71, 105.96) | 114 / 83 | 114 / 98 | 114 / 105 | 53 / 94 ms |

fps while panning; at least 82 with the flag on everywhere (aim was 45). The cost is the first drape of each tile and the land of new sites
as the view box moves (cached per site): a few more long tasks under ~100 ms while panning. Before the per-site cache, one-cell pieces and
one hash per corner, the same runs showed 65-90 fps at z13 and long tasks up to 370 ms.

Two limits added 2026-11-24, after `?sky=1` (74° tilt, far more tiles in view) made fields a steady cost while panning: a new patch set in view
re-drapes a tile only when the patches touching that tile changed (`tileLandKey`, a content hash; a place always gets the same patches), and a
tile where a 150 m field block is under 1.5 screen pixels is not draped at all (`LAND_MIN_PX` in `layers/close3d/landFeature.ts`), the haze and the ground's
own colour standing in. Rome 1000 BCE at zoom 12 with sky: `drapeLand` went from ~1.2 s to ~0.3 s of CPU in a 4 s pan and wheel.

Headless Chromium on the same machine was throttled to ~14 fps for both (frames stuck at 133 ms), so measure headed.

**Check it.** `pnpm --dir footsteps-web build && node footsteps-web/scripts/fields-shots.mjs --out <dir>` loads the four scenes (Nile
3000 BCE z13, northern Meseta 1000 CE z13, Rome 100 CE z12, Mongolian steppe 1000 CE z13) with and without the flag, serving the real data
from the primary checkout; `--scene id,year,lat,lon,zoom` adds one, `--query` adds flags.

**Limits.**
- HYDE's early cropland is thin (Memphis 3000 BCE ~1 % of each 5′ cell, Rome 100 CE ~2 %), so most early villages show the subsistence floor,
  not HYDE's number.
- The terrace test uses the close-up DEM, not `site_terrain.webp`'s 2.5′ slope class (finer, and it gives the contour direction).
- A herding camp's people stand where the people layer puts them; its grazed patch is centred on the camp's spot.
- At some flat Mongolian valley floors near Ulaanbaatar (e.g. 47.95° N 106.23° E, 49.70° N 105.97° E at zoom 14-15) the close-up 3D ground
  itself is not drawn, flag on or off (`?ground=1` shows no surface there either), so nothing is draped there.
- Fields are not drawn on the flat map (`?close3d=0`) or on the globe.

### By era and region (2026-11-28)

- **Which crop leads**: `cropsAround` (lib/food.ts) orders a cell's crops by how long they had been grown there (earliest era first),
  side crops (squash, beans, pulses, soybean, sugarcane) last. In table order Old World crops led wherever they had reached: central
  Mexico at 1600 farmed wheat and barley before maize.
- **No pasture without grazing animals**: `herdsAround` says whether any sheep, goat, cattle, horse, donkey, camel, llama, buffalo or reindeer (`lib/herdAnimals.json`) had
  reached the 5° cell; where none had (the pre-Columbian Americas outside the Andes, Oceania), the pasture share is fallow instead.
- **Swidden**: in the tropics, where a root or tree crop (cassava, yam, taro, banana, sweet potato) leads, a village's land is scattered
  round clearings cut from the forest, a third going back to bush, not 150 m strip blocks (Conklin 1957). Not where rice (paddies) or
  potato (tropical highlands, a stand-in for elevation the 5° list cannot see) is grown.

## Herds (`?herds=1`, off until reviewed)

A small herd by each herders' camp and village in view, seen from straight above, from zoom 15 (fully in at 16). A narrower
retry of the standing figures and animals of `?figures=1`, removed at review on 2026-11-28: domestic herds only, no wild animals (those are `?wild=1`, [close-up-alive.md](close-up-alive.md)).

| Part | Source | Label |
|---|---|---|
| Which animals | the food table: those that had reached the place's 5° cell by the year (`animalsAround`, `lib/waysOfLife.ts`); nothing before HYDE | modelled |
| How many, what they look like, where they stand, how they move | `layers/herds.ts`, `layers/HerdLayer.ts` | imagined |

- Herded: sheep, goats, cattle, zebu, water buffalo, horses, dromedaries, Bactrian camels, llamas, reindeer. One kind per herd,
  picked by weight. Not donkeys, pigs, dogs, poultry or guinea pigs. So the Americas have no herd before contact outside the
  Andes (llamas), and Oceania none (`herds.real.test.ts` checks the shipped table).
- A herders' camp has 12-20 animals: about a third in the corral (`corralOf`, `layers/fields.ts`), the rest grazing beyond it.
  A village has 4-9 on the nearest pasture or resting strip of its land, or just past its houses with no land drawn. Foragers
  keep none; towns' animals are not drawn. At most 600 in a view, in whole herds.
- None in a drawn river, the sea, past water or on ice (`herdOn`, `layers/close3d/herdFeature.ts`).
- Each animal stands and grazes, then walks on round a loop of 2.5 m, in the vertex shader; they are enlarged with the people, up
  to 4×. They are drawn over the ground without a depth test, as people are, so one can lie over a tree crown.
- Shots off and on: `node footsteps-web/scripts/fields-shots.mjs --flag herds --scene camp,1000,49.754,105.8273,16.5`.

## Rivers (on; `?rivers=0` off)

Today's rivers drawn on the close-up ground: Natural Earth 10m river centrelines (v5.1.2, public domain, the same source as the
freshwater-distance grid), baked by `footstep-generator/rivers_asset.py` into `public/water/rivers.json` (~1 MB, ~430 KB gzipped,
fetched once when the close-up first draws). Lines are simplified (Douglas-Peucker, ~500 m) and smoothed in the browser (Chaikin, two
rounds). `lib/rivers.ts` `riversForTile` densifies each line to the tile's mesh spacing and sets each point on the highest of the four
mesh vertices round it plus 2 m, so the flat triangles never hide it; a run breaks in the sea, in past water and under the ice sheet.
Width by Natural Earth scalerank (800 m for the largest down to 25 m), never under 1.2 screen pixels. One `PathLayer` per ground tile
that has rivers, built once per ground key.

Limits: courses are today's (the Yellow River, the Nile's delta branches and the Indus tributaries moved); the 1:10 million source is good
to a few hundred metres to a km, so a river can run along a valley side. With the sky's light they take the same tint and distance haze
as fields and trees (`SkyTint`); they have no ripples or glint. The "3D:" note's hover text says they are today's courses.

**Nothing stands in a drawn river** (`lib/riverBanks.ts`, 2026-12-20). One check, `RiverBanks`: a point is in a river when it is within
half its drawn width of its line. Rivers are not made `world.wet`, because `riversForTile` breaks its runs where the world is wet.

| What | In a river |
|---|---|
| Trees | left out (by the trunk; a crown may hang over the edge) |
| Field, garden, corral, clearing and market pieces; grazed wash | left out |
| A camp or village household (roof, hearth, smoke, people) | moved together to about as far past the bank as it was inside it (`ashoreHousehold`) |
| A town or named city whose market would be wet | the whole town moves until even the biggest market is dry (`siteClose`, `MARKET_REACH_M`) |
| A town roof | left out |
| A town doorstep | drawn again on one of the town's lanes (`doorstepOf`) |
| Loose hearth-cluster people (`?settlements=0`, other kinds of human) | moved to the bank |
| Lanes and tracks, and people walking them | cross (no ford or bridge is drawn) |

`?rivers=0` leaves placement as it was. `WorldAt.banks` carries the check to trees and fields; the people and dwellings take it from
`useCloseUp`. Known gaps: where a river's bed is at or below the year's sea level it is drawn as sea, wider than the river's line;
households moved from the water can crowd the bank.

## Nothing stands in the sea, a past lake or on the ice

One rule, `stands` in `layers/households.ts`: a household is dry or not as a whole, by where its dwelling stands. Its hut, hearth, smoke
and people go with it, and each of them also needs its own spot dry (a shore household's hearth or a member can be in the water).
Huts and hearths are judged by their tile's heights (`layers/close3d/shelterFeature.ts`); people, other kinds of human and smoke by the
drawn tiles (`lib/demTiles.ts` `wetAt`, `hooks/useGroundWet.ts`). Those left out are not moved (rivers move them to the bank; water here
needs the ground's height, which comes after placing). Town people are judged one by one, and the card's "N drawn" comes down with them;
a group's head count on the card stays the modelled one.

Limits: before a tile has loaded nobody is judged by it; on the flat map (`?close3d=0`, globe) people are not judged; a trip or a walking
loop (`lib/routine.ts`) can still cross water, as it can a river. No rule keeps a home or a person off a cliff (only fields have a slope
limit).

## Trees

On by default since 2026-11-28 (`?trees=0` off). The old `plants=1` marks mentioned below have since been removed.

Shaded, alpha-tested camera-facing impostors start at zoom 11. `TreeLayer` loads only when requested in the close-up. Its atlas has three variants each of conifer, broadleaf, palm, acacia, shrub and dead trees. Regenerate without a paid service with `cd footsteps-web && node scripts/tree-atlas.mjs` (seeded procedural SVG: each crown is a few ellipsoid lumps of small leaf clusters, each cluster lit as a point on its lump's sphere by an upper-left sun and drawn back to front over a dark interior, so tops are lit, undersides shaded and edges ragged; supersampled for soft alpha; about 55 KB).

`lib/trees.ts` reuses `plantsForTile` for biome density, snowline and sea eligibility, at up to 18,000 candidates per DEM tile. It also excludes below-sea terrain, dated lake surfaces and ice (the year's `WorldAt`, `lib/worldAt.ts`). Forest biome densities are much higher than savanna/grassland; these are imagined representative stems, not measured forest inventories. Household spots are computed even when roofs are hidden; each gets an 18 m minimum clearing plus crown radius. Atlas type, scale, tint and wind phase are stable per spot. Dead snags are an imagined 2.5%; palms a small fraction of tropical forest, not inferred species ranges.

The roots stand above the highest surrounding Terrarium mesh vertices, like dwellings, so steep coarse meshes cannot bury them. Height is metres, not a pixel minimum. Distance LOD has two parts. Per tile, `treeLodShare` uses the screen pixels a typical 20 m tree spans at the tile's point nearest the camera to draw every tree from 3+ pixels, a random-order prefix below that, and none under one pixel; the ground's biome colour stands in for the canopy there. In the shader, sprites fade out between one and four projected pixels, so the switch never pops. Tiles cache candidates by era and water/ice key. The prefix and the household clearings are applied on the GPU (`TreeLayer`: a per-tree rank, hidden above the share uniform; trees in a clearing get rank 2), so a tile's instance buffers are built once: before 2026-11-24 every camera move or new clearings list rebuilt them, about 3 s of CPU in a 4 s pan at zoom 12. The clearings are compared by content (`clearingsKey`), since the scene hands over a fresh list on most renders. Wind is a small vertex displacement on the shared animation clock (`still=1` freezes it). The note says “trees imagined”.

**From above** (2026-11-28): below a 25° camera tilt (`TOPDOWN_BELOW_PITCH` in `layers/TreeLayer.ts`; the close-up's default bird's-eye view)
a tree is drawn as its crown seen from overhead, not as the standing sprite, which from straight above lay on the map side-on like a lollipop.
The crown is a disc a share of the tree's height across (conifer 0.2, broadleaf 0.34, palm 0.3, acacia 0.44, shrub 0.36, dead 0.22 radius),
coloured from one texel of the sprite's own foliage (the kind is the atlas column), shaped in the fragment shader: soft lobes for broadleaf,
shrub and acacia, a spikier rim for conifers, a star of fronds for palms, bare branches for dead trees; leaf clumps and light from the
north-west. Views tilted by hand keep the sprites.

Height references are analogs, not a species map: [RHS Norway spruce](https://www.rhs.org.uk/plants/12899/picea-abies/details) reaches 30 m (chosen conifer 25 m); [RHS oak](https://www.rhs.org.uk/plants/14294/quercus-robur/details) 20–40 m (broadleaf 24 m); [FAO oil palm](https://ecocrop.apps.fao.org/ecocrop/srv/en/cropView?id=972) 18–30 m (palm 22 m); [FAO umbrella thorn](https://ecocrop.apps.fao.org/ecocrop/srv/en/cropView?id=2712) usually 4–15 m (acacia 10 m). Shrub 3 m is a deliberately smaller representative of woody scrub ([RHS hazel](https://www.rhs.org.uk/plants/hazel) is 4–8 m); dead 18 m assumes a broken mature stem. Every size varies by 0.7–1.3; no simulated species identification or seasonal date is claimed.

Verification: from `footsteps-web`, set `FOOTSTEPS_DATA` to a root containing independent `data/tiles`, build, then run `node scripts/measure-view.mjs --trees <workspace-evidence-dir>`. It captures Alps -1000 z13/14/15, Congo 1000 z14, Sahel -3000 z14 and Canada 1800 z14 off/on/old plants, reads actual tree layer instances to check water/ice/household exclusions and records forced-render frame rates. The source records coordinates; no substitute data is fetched. Follow with `pnpm visual` and the flag sweep. Evidence and performance results live outside git in the job workspace.

Results (2026-11-24, headless Chromium on Metal, 1440x900, forced redraws for 4 s; job evidence `trees-v4/`): no tree on water, ice or inside a clearing in any scene. Trees drawn and fps with the flag off / on / old `plants=1`: Alps -1000 z13 275k trees, 32 / 27 / 34; z14 88k, 21 / 22 / 23; z15 63k, 26 / 31 / 28; Congo 1000 z14 154k, 32 / 27 / 38; Sahel -3000 z14 49k, 20 / 27 / 21; boreal Canada 1800 z14 130k, 27 / 27 / 28. Run-to-run noise on this machine is about ±6 fps, larger than the trees' cost, and even flag off stays under the 40 fps aim here, so the headless rate is a relative measure: trees cost at most about 5 fps, and before the per-tile pixel LOD the Alps z13 view drew 328k trees at 10-14 fps.

Known limits: tree spacing is capped at 18,000 candidates per DEM tile (roughly one per 1,300 m² of forest at the equator), so at z14 a rainforest reads as scattered crowns over the dark forest ground, not as a closed canopy. Boreal and Alpine conifers read as forest because higher latitudes draw them larger at the same zoom. Raising the cap is the lever if Will wants denser woods. It costs instances roughly in proportion.

## Hearth smoke and firelight

On by default since 2026-11-28 (`?smoke=0` off). Every household of a group in view has a hearth: a thin plume of smoke, and at night
(by the local sun clock, `lib/sunTime.ts` through `lib/solarClock.ts`, so `?utc=` and `?warp=` bend it) a warm, flickering pool of light on the ground,
about a household's spacing wide, so a camp at night reads as a ring of fires. Everything about it is imagined: where a hearth is, how it burns, which way
the wind blows. "How we know this" says so.

- **Data** (`lib/hearths.ts`, pure and tested): `hearthsForView` takes the groups and towns in view that `useStreetScene` already reads for dwellings and returns one `Hearth`
  per household, at the place `sheltersForGroups` / `sheltersForTown` stand a dwelling (so the smoke is over its roof when `?shelters=1` is also on; it needs no dwelling table).
  A town roof is a hearth standing for several households and its smoke is thicker (`strengthOf`, capped at 2.5). At most `MAX_HEARTHS` = 1,200 are drawn
  (thinned by seed, so a pan keeps the same ones): at most 4,800 puffs and 1,200 pools. Each hearth has `PUFFS_PER_HEARTH` = 4 puffs spaced through a 40 s cycle.
- **One fire per family, coals late at night** (2026-12-09): one hearth per household (about 4.5 people, Hamilton et al. 2007) is the recorded pattern: Ju/'hoansi
  "families gathered at their own fires for the evening meal" (Wiessner 2014, PNAS 111:14027). The same paper has the fires fade to coals as people go to sleep, so the
  firelight now follows the local sun hour (`emberShareAt`, GLSL twin `FIRE_GLSL`): full in the evening, down to coals (35 % light, half the reach) from 22:00-23:30
  until people wake, half an hour before sunrise (flames come back over the half hour before that). The sunrise is the routine's own (`keptSunrise`, `lib/sunTime.ts`,
  day length held to 8-16 h), so wake runs from 03:30 to 07:30 with latitude and season. Before, every family's fire blazed all night, which at dawn read as more fire than people.
- **Name tags at the closest zoom** (2026-12-09): the sky lift kept the camera at least 80 m above the ground under it. At zoom 20 the camera is only ~100 m up, so that floor
  stood it about twice as far back as the zoom says and every pixel-sized mark, the name tags included, was drawn at about half size. The clearance is now at most half the
  camera's height (`MAX_CLEARANCE_SHARE`, `lib/sky.ts`). The tags are HTML since 2026-12-13 (`overlays/MapLabels.tsx`), so they keep their text size
  wherever the camera stands.
- **Wind**: one direction per 0.5° square (`windAt`, seeded by the square), swinging by up to 0.7 rad over about ten minutes.
- **Motion on the GPU** (`layers/SmokeLayer.ts`): a puff's only per-instance data is its seed (phase, wobble, size, strength) and the place's wind. The vertex shader turns the
  time uniform (`animClock`, frozen by `?still=1`) into a rise (90 m), a drift (up to 140 m with the wind), a widening and a fade, and builds the camera-facing sprite. No per-frame CPU work;
  the sun is read once every 5 s. The pool is a flat additive disc whose light is `1 - smoothstep(-0.12, 0.02, sun altitude)` at the hearth, flickering from three waves; by day its quad is sent outside the clip volume.
- **Enlarged puffs keep their real amount of smoke** (2026-11-28): a puff drawn at its minimum on-screen size, larger than its real size, has its
  alpha cut by the area ratio, so far out a village's hundreds of plumes add up to a faint haze, not the opaque white cushion they made over every
  village at zoom 12-13 before. Day smoke is a thinner blue-grey, browner near the fire.
- **Height**: the layers are drawn at z = 0, where the people's footprints are, above all the ground tiles. The brief asked for the ground height, but the close-up ground is raised
  by its height × 1.6 and the camera looks at sea level, so on high ground at close zoom the ground (and `?shelters=1` roofs) sit far up the screen from the people: at Madrid (1,076 m)
  at zoom 15 about 600 px. A hearth on the ground would be off-screen from its own people. (A layer inside a Close3D tile also cannot do it: the next tile's ground paints over it.)
  The close-up's loaded tile heights (`lib/demTiles.ts`) are still used to drop hearths over water or ice (ground the year's `WorldAt` calls sea, past water or ice). The fix that would let everything stand on the ground is the camera
  and the people following the ground height; it is not part of this flag.
- **Flat map** (`?close3d=0`, or zoom under 7.5): same layers at z = 0. Smoke and light fade in over zoom 11.5-13 (`smokeOpacity`). Globe view: none.

Check it: `pnpm build && node scripts/smoke-shots.mjs --out <dir>` (real data; each scene flag off and on: Meseta 1000 CE day and night at zoom 15, East Africa 50,000 BCE night, Rome 100 CE day and night at zoom 14;
`--still 0` lets the smoke move). Frame rate: `CLOSE=1 QUERY=smoke=1 node scripts/measure-view.mjs <base-url> <dir>` (street zoom only; leave `QUERY` out for the flag off).

Measured 2026-11-24, M5 Pro, headless Chrome on Metal, one run each, Madrid village zoom 15 and Rome zoom 14, 1000 CE (4,800 puffs, 1,200 pools at most): flag off 13.6 / 13.0 fps still and 25.6 / 27.2 panning; flag on 13.8 / 13.4 still and 27.2 / 29.3 panning. No measurable cost. Both are far under 45 fps, with the flag off as well: frames
come at 133 ms steps (the close-up and the settlement scene dominate here, on a machine running other jobs), so the 45 fps aim could not be tested in this run; the cost, not the level, is the result. Repeat on a quiet machine.

**Oil lamps in the Arctic (2026-11-28).** Foragers' households in the Inuit range where snow houses stood (`SNOW_HOUSES`, from 500 BCE)
north of 62°N burned seal oil in a soapstone lamp, not wood (Hough 1898): `lampsAt` gives them a small glow at night and no plume.

## People's footprints on the close-up ground (2026-11-28)

In the close-up the footprints (PeopleLayer) and hearths (smoke) stand on the drawn 3D ground (`drawnGroundZ` in `lib/demTiles.ts`: height × EXAGGERATION, cached, refreshed when tiles arrive), not at sea level. At sea level a tilted view slid them away from their huts, and the additive prints read as a cream "pancake" beside each village. The prints also shrink further out (`radiusScale` 0.35–1 below zoom 16), and when 3D dwellings are drawn the flat house icons in the people dots (`homes` uniform in MorphScatterplotLayer) are switched off so the village isn't drawn twice.

## Snow line, crevasses and the far plain (2026-11-28)

- **Snow line** (`lib/snowLine.ts`): each 0.5° climate cell's temperature is at the cell's mean height, now taken from one zoom-6 elevation tile (the tile holding the cell's centre). Each cell gets its own snow line (`snowLine`), and a point blends the four cells around it (sea cells drop out). Before, each ground tile used its own mean height, so the snow stopped in straight lines at tile edges (the Alps at zoom 9, 18,000 BCE) and a high tile bared its glaciers. Trees use the same line (`withSnowLine` in Close3DLayer), so none stand on glaciers. Check: Jungfrau cell (7.5–8°E, 46.5–47°N) at 1000 BCE is 5.5 °C over 1,202 m, so the line is near 3,000 m.
- **Crevasses**: the ice's "net of cracks" (one noise isoline, 420 m scale) read as contour lines or rivers from zoom 11. Now crevasse fields on steeper ice: short slots along the contours, every ~20 m of height, gone before they're under a pixel apart.
- **Fading by the pattern's own rate**: on a steep face seen head-on the horizontal metres per pixel (`gmpp`) are few while a pattern is packed tight, so fades keyed on `gmpp` let the ice streaks and the rock strata rule far faces like paper. They now fade by `fwidth` of their own coordinate. The slope per vertex is a five-vertex least-squares fit, because the upsampled elevation tiles step and a two-vertex slope flipped row to row.
- **The plain beyond the 3D tiles**: under the close-up the flat era backdrop shows past the loaded ground. From a camera lifted over the Alps it stood as a dark slab against the hazy horizon. With `?sky=1` it now takes `SkyTint` too (from the close-up module, so it isn't in the first load).

## The ground patterns' coordinate (2026-11-28)

The ground and field detail shaders (`layers/groundDetail.ts`) draw their noise in metres. These used to be `lon x cos(lat) x 111 km` from Greenwich: a sinusoidal projection, which shears by (lon in radians) x sin(lat) away from 0°. At Beringia (168°W, 64°N) a metre north moved 2.6 m "east", so grass, canopy, sand, ice and cloud shadows were drawn as diagonal streaks. The Americas, East Asia and Australia were the same, but Rome and the Alps looked fine. The shaders now measure from `weather.origin` (`patternOrigin`): a whole degree near the view that moves only after the view travels 3° from it. That keeps the shear under ~0.05 and keeps float32 precision. The patterns re-roll once when the origin moves.

## Far water and far clouds (2026-11-28)

- **Glint** (`layers/skyLight.ts`): the ripple lattice is coarsened to stay over ~3 pixels, and far out the drawn ripples kept full steepness and a power-180 highlight. Each pixel then caught or missed a pin-point sparkle, so Lake Mega-Chad at zoom 9 looked like TV static. The ripples now flatten by the coarsening factor, and the lobe widens with it (normalised, so the energy is kept). Far water shows a broad, soft glitter. The water's metre coordinate uses the same nearby origin as the ground patterns.
- **Cloud shadows** fade out from `gmpp` 20 to 60 (zoom ~10.5 to ~9; deck's 512-pixel tiles make `gmpp` about half the usual metres per pixel). Further out each cloud is a 5-20 pixel blotch: camouflage on white ice, blocky mottle on water.

## Fixed daylight while Day/night is off (2026-11-28)

The close-up's light used to follow the real clock even with Day/night shading off. So a viewer in the NZ evening saw Europe and Beringia at night, with dark ground, dark snow and glowing hearths, and took it for a rendering bug.

The close-up was then lit by a fixed sun while Day/night was off. Later the same day the **time-of-day dial** replaced the Day/night switch (`components/ui/TimeOfDayDial.tsx`, `lib/timeOfDay.ts`): the viewer picks the local sun hour at the view's centre, on a late-spring day of the view's hemisphere (sun declination about ±12°, so a dark night reaches about 65°), and the light, night shading, firelight and the people's routine all follow it. It starts at 10:30, so the default view is still daytime. `?hour=21.5` opens at that hour; `?utc=`, `?warp=` and `?still=1` still set the clock until the dial is turned.

The ground slope fit (`lib/close3d.ts` `fitSlope`) now uses only the vertices inside the tile near its edges. Clamping to the edge vertex read the ground beyond the edge as flat.

Open (2026-12-05, Alps `?year=1000&lat=46.55&lon=8&zoom=13`): faint straight edges on snow at tile borders, seen once on prod, not reproduced (no GPU render in the job). Snow colour is tile-independent (`snowLine.ts`), so the likeliest cause is the one-sided slope fit: the two tiles sharing an edge each fit from their own side, so on curved ground the edge normals differ a little and the shared edge shows as a faint lit line. A fix needs neighbour heights (a one-vertex border) and a look at prod to confirm.

Seams that remain between tiles in tilted views come from deck.gl drawing farther tiles at a lower zoom, whose elevation tiles are coarser. The nearer, finer tiles also show the stair-steps of the upsampled elevation data as chevrons on smooth snow.

## The camp up close (2026-11-28)

The next step from symbols to a scene at zoom 15-19. Everything here is imagined presentation over the modelled group; only the sun's direction and the mapped rivers are computed.

- **Siting** (`lib/campSiting.ts`): a camp or village with a Natural Earth river within `RIVER_REACH_M` (1.5 km) moves to that river's bank, on the side it was on, `BANK_STANDOFF_M` (70 m) back from the edge. Hunter-gatherer camps sit within a few hundred metres of drinking water, on drier ground above it (Binford 2001; Kelly 2013). Streams too small for a 1:10M map are unknown, so most camps keep the ranked spot (`siteRanking.ts`). Applied in `hooks/useStreetScene.ts` to people and dwellings alike, not to the far glow; a town is not moved to a bank, only out of the water ("Rivers", above).
- **Layout** (`households.ts`): camp households 12 m apart (was 40; Yellen 1977, Binford 1983), each hut's door turned to the camp middle (`facingOf`), its hearth `HEARTH_FROM_HOME_M` in front (`hearthOf`). People stand round their hearth, villagers round their house. The trodden clearing (`fields.ts`, kind 5) fits the ring, with a ragged grassy rim (`groundDetail.ts`).
- **Shelters** (`campLook.ts`, `ShelterLook` extension): procedural surface by material (thatch, hide panels, bark strips, mottle, blocks, rows), weathering, a door on the facing side, a smoke hole on cones, sun Lambert shading. Mesh segments 8 → 16. Fixed: the yaw went into roll (`[0,0,yaw]`), which tipped gabled houses over; now `[0, yaw, 0]`.
- **Hearths** (`hearthMeshes`): ash disc, a ring of nine stones, four logs pushed in star-fashion with charred ends, unlit embers, a woodpile; drawn from zoom 16. Smoke thins to 25 % over zoom 15-17 (`smokeCloseFade`) so the plume doesn't hide the camp; firelight unchanged.
- **Sun shadows** (`lib/sunShadow.ts`): one sun for the view from the time-of-day dial; shadows fade in from the horizon to 8 degrees and are capped at 3x height. Trees (`TreeLayer`, top-down), shelters (`GroundShadowLayer`, from zoom 13) and people cast them. Tree shadows are faint over dark forest floor.
- **People** (`PeopleLayer.ts`): from zoom 16.8 to 17.8 (`FIGURE_ZOOM`) the newest print becomes a top-down figure: head, shoulders, arms, clothes colour, lying/sitting/standing pose, with its own shadow. Footprints stay below that.
