---
id: research-0023-dwellings-village-zoom
type: research
purpose: "Why dwellings cannot be read at village zoom, and before/after shots of three preview options (?dwellings=big,roofs,yard) for Will to judge"
date: 2026-11-29
tags: [research, close-up, shelters, dwellings, flags]
related: ["ops/settlements.md", "ops/flags.md", "research/0020-close-up-wave-sceptical-review/research.md"]
---

# Dwellings at village zoom

Vision alignment: Footsteps, the close-up scene.

**Status: options built behind `?dwellings=`, nothing changed by default. Waiting for Will to pick.**

**Verdict:** research 0020 was right that dwellings cannot be read at zoom 16 (reproduced: shelters on vs off differ in 0.044% of pixels),
but "dark roofs on dark ground" is only part of it. **The people marks cover the houses.** They are drawn much larger than life, at the
household, which is where the house stands. With the marks hidden (a probe, not an option), today's houses are small but visible:

![left: today with people hidden; right: big + roofs with people hidden](village16-people-hidden.webp)

## Options

Try on any close-up: add `?dwellings=big`, `roofs`, `yard`, or a comma-separated mix. Rome village of ~700:
`?year=-1000&lat=41.91&lon=12.508&zoom=16`.

| Option | What it does | Zoom 16 | Cost |
|---|---|---|---|
| `big` | at least 12 px across (today 6) | shapes show round the people, still brown on dark | about 2x real size at zoom 16, more further out, so out of scale with fields and trees |
| `roofs` | roofs mixed 55% towards pale straw | hardly any change on its own | materials look more alike |
| `yard` | pale trodden earth under each dwelling (imagined) | each household is findable; the house itself stays small | a new imagined thing, and the hover line does not name it |
| `big,roofs` | both | houses read as houses where not covered | both costs above |

![Rome village, zoom 16, middle of the frame enlarged](village16.webp)

At zoom 18 dwellings are real size (`big` does nothing) and already read; `roofs` makes them clearer, `yard` adds a disc round each:

![the same village at zoom 18](village18.webp)

**Recommendation:** `big,roofs`, then look at the people marks. `yard` is the choice if "where are the households" matters more than
"what are the houses like". No option here is enough while the people marks sit on top.

## Where none of them help

- **Forager and herder camps.** Huts are 12 m apart (13 px at zoom 16) and ~30 people stand among them: the marks cover the whole camp.
  Only the `yard` ring peeks out. East Africa 50,000 BCE (`lat=-2.32566&lon=36.56797`):

  ![a camp of 30, zoom 16](camp16.webp)

- **Night** (21:50 local): the hearth light pools and the people are all there is to see; no option changes the picture noticeably.
- **A roof shadow**, the third idea in the task, is already drawn from zoom 13 (`GroundShadowLayer`), and dark on dark does not help, so
  `yard` was built in its place.

## Not checked

Towns and cities (dense roof clusters: `big` will make roofs overlap), zooms below 15, frame rate with `yard` on (one more scatterplot
layer per tile), touch devices.

## Reproduce

`pnpm build`, then `node scripts/dwelling-shots.mjs --out DIR` in `footsteps-web/` (real data; scenes `village15`, `village16`,
`village18`, `camp16`, `night16`).

## Next

Once Will picks: make it the default, delete the other options, `lib/dwellingLook.ts`'s parsing and the `dwellings` flag. Separately:
make the people marks smaller or see-through where a dwelling stands under them.
