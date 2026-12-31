/**
 * The URL contract, shared by the browser and Node verification scripts. A flag is one row here, and nothing lists the flags again.
 *
 * `record`: which part of the page's one record of flags holds it (lib/pageFlags.ts): 'closeUp' for the close-up scene
 *   (lib/closeUp.ts), 'page' for the rest. Without it, the feature reads the flag itself (lib/flags.ts).
 * `firstRender`: on before the address is read. Only for a flag that only hides something; any other starts off.
 * `menu`: its switch in "What to draw" (lib/flagChoices.ts). Rows are in menu order. `live`: changes without a reload; needs a `record`.
 * `what`, `doc` and `reviewed` are notes for people: the app's build leaves them out (lib/shims/flagNotesLoader.cjs), so write each
 * as one quoted string and read none of them in the app.
 */
export const FLAGS = /** @type {const} */ ([
  // In "What to draw", under Close-up.
  { name: 'sky', kind: 'off-switch', on: '0', default: 'on', what: 'Close-up light from the local sun clock, distance haze into a sky at the horizon, animated water with glint, shallows and shore foam', doc: 'close-up-scene.md', reviewed: 'yes (2026-11-28, kept on)',
    record: 'closeUp', menu: { group: 'Close-up', label: 'Sky and sunlight', hint: 'Light from the local sun clock, haze into a sky at the horizon (tilt by hand to see it), moving water' } },
  { name: 'trees', kind: 'off-switch', on: '0', default: 'on', what: 'Shaded biome tree impostors, household clearings and distance LOD; trees imagined', doc: 'close-up-scene.md', reviewed: 'yes (2026-11-28, kept on)',
    record: 'closeUp', menu: { live: true, group: 'Close-up', label: 'Trees', hint: 'Trees by biome, with clearings round homes (imagined)' } },
  { name: 'rivers', kind: 'off-switch', on: '0', default: 'on', what: "Today's rivers (Natural Earth 10m, `public/water/rivers.json`) draped on the close-up ground as paths; courses that moved are drawn where they run now; none under the sea, ice or past water", doc: 'close-up-scene.md', reviewed: 'no',
    record: 'closeUp', menu: { group: 'Close-up', label: 'Rivers', hint: 'Today’s rivers (Natural Earth 10m) drawn on the close-up ground; courses that moved are drawn where they run now' } },
  { name: 'fields', kind: 'off-switch', on: '0', default: 'on', what: 'Imagined fields, gardens, terraces, corrals, grazed grass and worn paths round each group in the close-up; farmed share from HYDE cropland', doc: 'close-up-scene.md', reviewed: 'yes (2026-11-28, kept on)',
    record: 'closeUp', menu: { live: true, group: 'Close-up', label: 'Fields and paths', hint: 'Fields, gardens, terraces, corrals and worn paths round each group (extent modelled, layout imagined)' } },
  { name: 'herds', kind: 'opt-in', on: '1', default: 'off', what: 'Domestic herds seen from above beside herding camps and villages in the close-up (zoom 15+); which animals from the food table, counts, looks and positions imagined', doc: 'close-up-scene.md', reviewed: 'no',
    record: 'closeUp', menu: { live: true, group: 'Close-up', label: 'Herds', hint: 'Flocks and herds by herding camps and villages, close in (which animals: the food table; the rest imagined)' } },
  { name: 'wild', kind: 'opt-in', on: '1', default: 'off', what: 'Wild herds walking past the camps in the close-up (zoom 14+): which animal from the modelled natural ranges, the herd and its path imagined', doc: 'close-up-alive.md', reviewed: 'no',
    record: 'closeUp', menu: { live: true, group: 'Close-up', label: 'Wild herds', hint: 'Large wild animals walking past the camps, close in (which animal: modelled ranges; the rest imagined)' } },
  { name: 'sound', kind: 'opt-in', on: '1', default: 'off', what: 'A Sound button: wind, water, birds, crickets, fires and work, synthesised from what is on screen (imagined)', doc: 'close-up-alive.md', reviewed: 'no',
    record: 'page', menu: { live: true, group: 'Close-up', label: 'Sound', hint: 'Adds a sound button: wind, water, birds, crickets, fires and work (imagined)' } },
  { name: 'shelters', kind: 'off-switch', on: '0', default: 'on', what: 'One dwelling per household in the close-up, typed from the analog society\'s house codes', doc: 'settlements.md', reviewed: 'yes (2026-11-28, kept on)',
    record: 'closeUp', menu: { group: 'Close-up', label: 'Shelters', hint: 'One dwelling per household, its type from the analog society’s house codes' } },
  { name: 'smoke', kind: 'off-switch', on: '0', default: 'on', what: 'A smoke plume from each household\'s hearth, drifting with the wind, and warm light pools on the ground at night (all imagined)', doc: 'close-up-scene.md', reviewed: 'yes (2026-11-28, kept on)',
    record: 'closeUp', menu: { live: true, group: 'Close-up', label: 'Hearth smoke', hint: 'Smoke from each hearth, and firelight at night (imagined)' } },
  { name: 'ground', kind: 'off-switch', on: '0', default: 'on', what: 'Biome surface detail (grass, canopy, sand ripples, cracked ice, reeds, rock) in the close-up ground shader; the note says "surface imagined"', doc: 'close-up-scene.md', reviewed: 'yes (2026-11-28, kept on)',
    record: 'closeUp', menu: { group: 'Close-up', label: 'Ground texture', hint: 'Grass, canopy, sand ripples, cracked ice, reeds and rock in the ground (imagined)' } },
  { name: 'weather', kind: 'off-switch', on: '0', default: 'on', what: 'Imagined weather in the close-up ground shader: cloud shadows drifting by the place\'s rainfall, gusts through grass and reeds; works with or without ground=1; the note says "weather imagined"', doc: 'close-up-scene.md', reviewed: 'yes (2026-11-28, kept on)',
    record: 'closeUp', menu: { live: true, group: 'Close-up', label: 'Weather', hint: 'Cloud shadows by the place’s rainfall and wind in the grass (imagined)' } },
  // In "What to draw", under People.
  { name: 'humans', kind: 'off-switch', on: '0', default: 'on', what: 'Other kinds of human (Neanderthals, Denisovans, floresiensis, luzonensis)', doc: 'other-humans.md', reviewed: 'n/a (default)',
    record: 'page', firstRender: true, menu: { live: true, group: 'People', label: 'Other humans', hint: 'Neanderthals, Denisovans, Homo floresiensis and Homo luzonensis: guessed bands and key dated sites, until each was last seen' } },
  { name: 'routine', kind: 'off-switch', on: '0', default: 'on', what: 'Each person at street zoom follows a daily routine for the local sun time (asleep, hearth, play, trip)', doc: 'routine.md', reviewed: 'yes (2026-11-28, kept on)',
    record: 'page', menu: { group: 'People', label: 'Daily routine', hint: 'People follow a day by the local sun time: asleep, hearth, play, trips' } },
  { name: 'follow', kind: 'opt-in', on: '1', default: 'off', what: 'Follow their day: play one person\'s day from waking to sleep in about a minute, the camera going with them (imagined)', doc: 'close-up-alive.md', reviewed: 'no',
    record: 'page', menu: { group: 'People', label: 'Follow a day', hint: 'Play one person’s day from waking to sleep, the camera going with them (imagined)' } },
  { name: 'avatar', kind: 'off-switch', on: '0', default: 'on', what: 'The person card shows a rigged, animated 3D figure (CC0 Quaternius body; clothes, hair and ornaments by era, place and way of life from a cited table; a tool and work loop by role; drag to turn) instead of the drawing', doc: 'avatar.md', reviewed: 'yes (2026-11-28, kept on)',
    record: 'page', menu: { group: 'People', label: '3D person', hint: 'An animated 3D figure in the person card instead of the drawing' } },
  { name: 'theirgroup', kind: 'opt-in', on: '1', default: 'off', what: 'A "Their group" block on the clicked person\'s card: household size, and what was recorded for the analog society the group was drawn from (group size, moves, home after marriage, wider authority)', doc: 'ethnography.md', reviewed: 'no',
    record: 'page', menu: { group: 'People', label: 'Their group', hint: 'On a clicked person’s card: household, and what was recorded for a society like their group (modelled)' } },
  { name: 'knew', kind: 'opt-in', on: '1', default: 'off', what: 'Who they knew: clicking a forager band (or one of its people) draws two faint rings round it, the nearest ~165 foragers (a gathering, usually a year or more apart) and ~840 (their wider world), sizes from Hamilton et al. 2007; the card names each ring', doc: 'ethnography.md', reviewed: 'no',
    record: 'page', menu: { group: 'People', label: 'Who they knew', hint: 'Click a forager band: faint rings for the ~165 they gathered with and the ~840 of their wider world (modelled)' } },
  { name: 'lived', kind: 'opt-in', on: '1', default: 'off', what: 'How they lived: belief, conflict and trade rows on a clicked person\'s card, in the Their group block, each recorded for the analog society; a row with no record is left out', doc: 'ethnography.md', reviewed: 'no',
    record: 'page', menu: { group: 'People', label: 'How they lived', hint: 'On a clicked person’s card: belief, conflict and trade, as recorded for a society like their group' } },
  // In "What to draw", under Data.
  { name: 'ice', kind: 'off-switch', on: '0', default: 'on', what: 'Dated ice-sheet margins (PaleoMIST 1.0, nearest 2.5 ka epoch, 0-80 ka): white overlay, close-up ice surface, groups kept off the ice, hover row', doc: 'ice-sheets.md', reviewed: 'yes (2026-11-28, kept on)',
    record: 'page', menu: { group: 'Data', label: 'Ice sheets', hint: 'Dated ice-sheet edges, 0-80,000 years ago (PaleoMIST)' } },
  { name: 'pastwater', kind: 'off-switch', on: '0', default: 'on', what: 'Dated past-water scenarios (Lake Mega-Chad, European LGM lakes and rivers, Mesopotamian coast) in the Earth image, the site ranker and the close-up lake plane', doc: 'past-water.md', reviewed: 'yes (2026-11-28, kept on)',
    record: 'page', menu: { group: 'Data', label: 'Past lakes and coasts', hint: 'Dated past water: Lake Mega-Chad, European glacial lakes, the Mesopotamian coast' } },
  { name: 'spread', kind: 'off-switch', on: '0', default: 'on', what: 'HYDE people moved by climate-then-vs-now within continent regions, 10,000-4,000 BCE ("Adjusted spread (modelled on HYDE)")', doc: 'hyde-climate-spread.md', reviewed: 'yes (2026-11-28, kept on)',
    record: 'page', menu: { group: 'Data', label: 'Climate-adjusted spread', hint: 'HYDE people moved by climate then vs now, 10,000-4,000 BCE (modelled)' } },
  { name: 'terrain_tiles', kind: 'off-switch', on: '0', default: 'on', what: 'The 500 m photo pyramid recoloured per year on the GPU, zoom 3-8 and the close-up ground colours', doc: 'terrain-images.md, terrain-bench.md', reviewed: 'yes (2026-11-28, kept on)',
    record: 'closeUp', menu: { group: 'Data', label: 'Sharper terrain', hint: 'The 500 m photo pyramid, recoloured per year, at zoom 3-8' } },
  // In "What to draw", under Extras.
  { name: 'sheet', kind: 'off-switch', on: '0', default: 'on', what: 'On a phone: an open card in a short bottom sheet over the time bar (drag up for more), or a side panel on its side', doc: 'mobile.md', reviewed: 'no',
    record: 'page', menu: { group: 'Extras', label: 'Phone sheet layout', hint: 'On a phone: the cards in a sheet you drag (peek, half, full), or a side panel when the phone is on its side' } },
  { name: 'food', kind: 'off-switch', on: '0', default: 'on', what: 'Hover card row: crops and animals around, and forager staples (modelled)', doc: 'food.md', reviewed: 'yes (2026-11-28, kept on)',
    menu: { group: 'Extras', label: 'Food in hover card', hint: 'Crops, animals and forager staples around the cursor (modelled)' } },
  { name: 'langs', kind: 'off-switch', on: '0', default: 'on', what: '"Languages spreading here" hover line from cited expansion boxes (never before 3050 BCE)', doc: 'languages.md', reviewed: 'yes (2026-11-28, kept on)',
    menu: { group: 'Extras', label: 'Spreading languages', hint: '“Languages spreading here” in the hover card (from 3050 BCE)' } },
  // Not in the menu.
  { name: 'coast', kind: 'opt-in', on: '1', default: 'off', what: 'Draws the modern coastline (Natural Earth 110m) over the terrain image', doc: 'terrain-images.md', reviewed: 'n/a (debug overlay)' },
  { name: 'close3d', kind: 'off-switch', on: '0', default: 'on', what: 'The 3D landscape from zoom 8, seen from straight above; `=0` keeps the map flat', doc: 'close-up-scene.md', reviewed: 'n/a (default)',
    record: 'closeUp' },
  { name: 'hover', kind: 'off-switch', on: '0', default: 'on', what: 'The hover card (habitat, climate, people, way of life under the cursor)', doc: 'habitat-lookup.md', reviewed: 'n/a (default)',
    record: 'page', firstRender: true },
  { name: 'hints', kind: 'off-switch', on: '0', default: 'on', what: "A new visitor's one-line hints (scrub time, zoom in, click someone), each gone once done", doc: 'first-visit.md', reviewed: 'no' },
  { name: 'tags', kind: 'off-switch', on: '0', default: 'on', what: 'Name tags on people at street zoom', doc: '../../footsteps-web/AGENTS.md (no ops doc)', reviewed: 'n/a (default)',
    record: 'page', firstRender: true },
  { name: 'names', kind: 'off-switch', on: '0', default: 'on', what: 'Imagined names, in the script of their place and time, on person tags, villages and person cards', doc: 'names.md', reviewed: 'no',
    record: 'page' },
  // A value picks a look.
  { name: 'mode', kind: 'choice', default: 'units (people view chosen by zoom)', what: '`units` or `grid` forces one people look and shows the mode button', doc: 'grid-images.md', reviewed: 'n/a (debug)' },
  { name: 'bar', kind: 'choice', default: 'new time bar', what: '`old` shows the previous two-strip time navigator for comparison', doc: '../../footsteps-web/AGENTS.md (no ops doc)', reviewed: 'n/a (debug)' },
  { name: 'dwellings', kind: 'choice', default: 'dwellings as usual', what: 'Preview options for reading dwellings at village zoom, any mix: `big` (at least 12 px), `roofs` (paler), `yard` (pale trodden earth under each; imagined)', doc: 'settlements.md', reviewed: 'no' },
  // Debug.
  { name: 'still', kind: 'debug', on: '1', default: 'off', what: 'Stops time-based animation so the same scene gives the same pixels (visual regression)', doc: 'visual-regression.md', reviewed: 'n/a (debug)' },
  { name: 'utc', kind: 'debug', default: 'now', what: 'Start the sun clock at this UTC hour (e.g. 6.5)', doc: 'routine.md', reviewed: 'n/a (debug)' },
  { name: 'warp', kind: 'debug', default: '1', what: 'Run the sun clock this many times faster than real time', doc: 'routine.md', reviewed: 'n/a (debug)' },
  { name: 'fps', kind: 'debug', on: '1', default: 'off', what: 'Shows frames a second and the pixel ratio drawn, mid-screen, for reading on a real phone', doc: 'mobile.md', reviewed: 'n/a (debug)',
    record: 'page' },
  { name: 'dpr', kind: 'debug', default: 'the screen\'s own', what: 'Draw the map at this pixel ratio (e.g. 2 or 1.5), to compare frame rates on a real phone', doc: 'mobile.md', reviewed: 'n/a (debug)' },
  // Where the camera starts.
  { name: 'year',kind: 'view', default: 'the app\'s start year', what: 'Start year (negative = BCE)', doc: 'visual-regression.md', reviewed: 'n/a (view)' },
  { name: 'lat', kind: 'view', default: 'globe', what: 'Start latitude', doc: 'visual-regression.md', reviewed: 'n/a (view)' },
  { name: 'lon', kind: 'view', default: 'globe', what: 'Start longitude', doc: 'visual-regression.md', reviewed: 'n/a (view)', aliases: ['lng'] },
  { name: 'zoom', kind: 'view', default: 'globe', what: 'Start zoom', doc: 'visual-regression.md', reviewed: 'n/a (view)', aliases: ['z'] },
  { name: 'hour', kind: 'view', default: '10.5', what: 'Start the time-of-day dial at this local sun hour (e.g. 22)', doc: 'routine.md', reviewed: 'n/a (view)' },
  { name: 'sun', kind: 'view', default: 'the latitude’s hemisphere', what: '`north` or `south`: whose day the time-of-day sun is on, when the view has crossed the equator since the dial was set', doc: 'shared-links.md', reviewed: 'n/a (view)' },
  { name: 'globe', kind: 'view', default: 'this browser’s choice; off for a link to a view',what: '`1` opens the 3D globe', doc: 'shared-links.md', reviewed: 'n/a (view)' },
]);

/** Every name a flag can be spelled as in the URL. */
export const FLAG_NAMES = FLAGS.flatMap((f) => [f.name, ...(f.aliases ?? [])]);

