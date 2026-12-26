---
id: ops-close-up-alive
datasets: [phylacine, krapp, natural-earth]
type: ops
purpose: "Three prototypes that make the close-up feel alive, each off behind its own flag (follow a day, wild herds passing, sound): links to try, what is imagined, how each works and is checked, what next, the five ideas not built"
---

# Making the close-up feel alive: three prototypes to pick from

Built 2026-12-23, all **off by default** and independent: keep any one alone. With the flags off nothing changes.

## Try them

| Flag | What you get | Link |
|---|---|---|
| `?follow=1` | Press **Follow their day**: the camera goes with one person from waking to sleep in about a minute, the sun moving over them | [A fisher, East Africa, 50,000 BCE](https://footsteps.willhs.me/?year=-50000&lat=4.65666&lon=36.00811&zoom=17&follow=1) |
| `?wild=1` | A herd of large wild animals walks past the camp | [Mammoths, Volga, 18,000 BCE](https://footsteps.willhs.me/?year=-18000&lat=50.17057&lon=44.32565&zoom=16.8&wild=1) · [Reindeer, Dnieper](https://footsteps.willhs.me/?year=-18000&lat=51.23737&lon=32.17649&zoom=16.8&wild=1) · [Elephants, Serengeti, 10,000 BCE](https://footsteps.willhs.me/?year=-10000&lat=-1.98600&lon=34.50528&zoom=16.8&wild=1) · [Bison, Great Plains, 1000 CE](https://footsteps.willhs.me/?year=1000&lat=44.67982&lon=-101.03645&zoom=16.8&wild=1) |
| `?sound=1` | A Sound button in the controls: wind, water, birds, crickets, fires and work, from what is near the middle of the view | [Night, Serengeti, 10,000 BCE](https://footsteps.willhs.me/?year=-10000&lat=-1.98600&lon=34.50528&zoom=17.5&hour=22.5&sound=1) |
| All three | | [Mammoth camp](https://footsteps.willhs.me/?year=-18000&lat=50.17057&lon=44.32565&zoom=17&follow=1&wild=1&sound=1) |

**What to judge.** Follow: is a minute right, and is the camera calm enough? Wild: animals are drawn up to four times their size when far
out, so they show beside people, who are enlarged more; is that all right? Sound: nobody has listened to it yet. It was checked by
recording it and reading the spectrogram, so your ears are the test.

## What I would do next

1. **Keep Follow** and put its button on the person card. It uses only what the map already knows, and makes the daily routine visible.
2. **Wild herds** second: let people notice them (hunters walk out towards the herd), and check the ranges with odd results, such as
   straight-tusked elephants in Moravia at 28,000 BCE, which come from PHYLACINE's natural ranges and one extinction date per species.
3. **Sound** depends on how it sounds to you. If the idea is right but the sounds are not, swap in public-domain (CC0) recordings.

## Five ideas not built

1. **The evening fire**: after dark a band gathers round one large fire for stories and dance (Wiessner 2014, already cited in
   `lib/hearths.ts`). The strongest of the five; it would pair well with Follow.
2. **Moving camp**: a band packs up and walks in single file to its next camp. Camp moves are not modelled yet.
3. **The season turning**: snow, leaf and work changing through a year. `?seasons=1` was removed at review on 2026-11-28, so not repeated.
4. **Birds overhead**: flocks and their shadows crossing the ground. Pretty, but says little about people.
5. **Fires answering**: at dusk, camps in sight of each other light up one after another. Best seen further out than the close-up.

## How each works

- **Follow** (`lib/followDay.ts`, `hooks/useFollowDay.ts`, `overlays/FollowDay.tsx`). A day is a list of beats that join end to end, each
  with its own playing time, made from the person's `DayPlan` (`lib/routine.ts`). One constant speed would throw a long walk across the
  screen in seconds. It moves the one sun clock, so light, fires and everyone else follow. A drag, a scroll, Escape, WASD, the camera buttons,
  the dial, a change of year or Stop ends it and leaves the dial at that hour. The pattern of the day is modelled; this person and their day are imagined.
- **Wild herds** (`lib/wildHerds.ts`, `layers/WildHerdLayer.ts`, `hooks/useWildHerds.ts`, `overlays/WildHerdLabels.tsx`). Zoom 14 and
  closer. *Modelled*: which animals can be there (the hover card's natural ranges and extinction dates, `lib/fauna.ts`). *Imagined*: that
  a herd came by, which one, its size, looks and path. Each band has one, half the herding camps and a quarter of the villages. The path
  keeps 70 m from the homes and off water. Not a tile feature: an animal would vanish at a tile's edge. The walk is `memberAt`, copied in
  the vertex shader: change both.
- **Sound** (`lib/soundscape.ts` the mix, `lib/soundTextures.ts` the sounds, `lib/soundEngine.ts`, `hooks/useSoundscape.ts`,
  `overlays/SoundButton.tsx`). Nine looping sounds made from numbers, no recordings and no download. Their volumes follow the zoom, sun,
  biome, warmth, rain, and distance to water, a camp and a wild herd. The caption names what is heard and says it is imagined. Silent
  until clicked, and in a hidden tab.

The code of all three loads only with its flag (`overlays/aliveLazy.ts`, `hooks/useWildHerds.ts`).

## Checks

**The links above** (and any added to this page) must each open on a group the map draws, and a wild link on a herd of the animal it
names: `pnpm --dir footsteps-web check:links` (`lib/closeUpLinks.real.test.ts`; CI runs it on every push, with the year images from
the live site). A change to who is drawn where can empty them: on 2026-12-25 all seven were, when thin cells stopped each holding a
group ([settlements](settlements.md)). A failing link's message gives the nearest spot that passes, ready to paste here.

On a built `out/`, with real data: `node footsteps-web/scripts/alive-shots.mjs <command> --to DIR`

| Command | Checks | 2026-12-23 |
|---|---|---|
| `off --against DIR` | flags off, still: same pixels and layers as another build | 4 scenes, 0 of 1,024,000 pixels differ from the build before |
| `fps` | frame rate with each flag against without, in turns | 120 fps both ways for all three, which is the screen's cap on this Mac, so a smaller cost under the cap would not show |
| `hands` | a drag, Escape, Stop, WASD, the dial (click and arrow key) and a new year end the playing | all seven do |
| `sound` | records the page by day, by night and high up; caption and level | day: knapping, leaves, herd, birds; night: crickets, fire, wind; high up: wind |
| `shots`, `clips` | pictures and clips | |

With no flags the page's first load grows from 488 to 490 kB.
