---
id: names
datasets: [phoible, wals, glottolog]
type: reference
purpose: "The imagined-name library (footsteps-web/lib/names.ts): how a place, year and id become a name, its sound data asset, how to rebuild it, what it labels, and its limits (method: research 0031)"
---

# Imagined names

`footsteps-web/lib/names.ts` gives a person or village an **imagined** name from a place, a year and a stable id. It is a
pure library: nothing on the map shows names yet. Writing a name in its script is [name scripts](name-scripts.md). Method and evidence:
[research 0031](../research/0031-imagined-names-and-scripts/research.md).

```ts
const data = { sounds /* /names/sounds.json */, expansions /* /languages/expansions.json */ };
const n = imaginedName(data, { lat, lon, year, id, kind: 'person' }); // or 'village'
n.roman;               // "Imil"
n.syllables;           // sounds, for spelling in a script
n.rowId;               // the script row this name is written in, or null (no writing known)
soundBasis(n.source);  // the hover card's words for where the sounds came from
```

- **Same request and data, same name.** The seed is `kind:id`. Pass a stable id: never `Person.id`, which counts the
  people in view. A new year or a rebuilt asset can change a name.
- `rowId` in the request is the script row the caller writes in; the sounds then follow the language it wrote. Left out,
  one of the rows in use there is drawn. `null` means no script.
- One name costs about 0.1 ms (150 tags about 11 ms on an M-series Mac).

## Where the sounds come from

| Tier (`source.tier`) | When | Sounds |
|---|---|---|
| `macroarea-pool` | Before 3050 BCE | Sounds at least 20% of the macroarea's languages have; no language is named |
| `written-language` | The script row says which language it wrote | A living relative in that Glottolog group, within 3,500 km |
| `family-spreading` | 3050 BCE to 1499, a cited [expansion](languages.md) covers the place | A language of that family, within 3,500 km |
| `later-language` / `documented-nearby` | Otherwise (before / from 1500) | One of the 4 nearest languages within 900 km, else the nearest |

Labels: the name is **imagined**; the sounds are **modelled** (a relative's or a neighbour's, never "Akkadian sounds").
The tiers are in `soundBasis`. Real famous names (and a few crude English words) are redrawn (`TAKEN` in `names.ts`).

## Data and rebuild

```bash
poetry run python footstep-generator/anthropology/name_sounds.py fetch   # ~15 MB into data/raw/, sha256 pinned
poetry run python footstep-generator/anthropology/name_sounds.py         # -> footsteps-web/public/names/sounds.json
```

In a job worktree `data/raw` points into the main checkout: set `FOOTSTEPS_RAW` to a scratch directory.

- Inputs: PHOIBLE 2.0 (one inventory per language), WALS 12A (syllable structure), Glottolog 5.4 (the family tree),
  `anthropology/written_languages.yaml` (68 sourced script rows: area, years, language written) and the groups named in
  `public/languages/expansions.json`. `tests/test_name_sounds.py` fails when the asset is behind either table.
- The asset is 2,147 languages in 426 KB (about 100 KB gzipped), committed, **CC BY-SA 3.0** because it is made from PHOIBLE.
  Keep it separate from the CC BY-NC-SA atlas.

## Limits

- **From 1500, sounds are the documented local language's** (research 0031's method). Settlers are not modelled: New
  York in 1800 gets an Indigenous language's sounds, although the expansion rows know English arrived.
- Before 3050 BCE one pool covers a whole macroarea, so Ireland and Japan sound alike.
- An inventory and a syllable shape, not each language's rules: no tone, patronymics, clan names or meaningful parts.
  Cluster-heavy languages still give some clunky names.
- The script rows' boxes are drawn by hand and their dates come from Wikipedia; check a box before showing its claim.
- `written_languages.yaml` came from research 0031's script table. A script-spelling table must use the same row ids.

## Changed from the research prototype

Syllable shape is worked out from the language's own position (the prototype used the person's place), so a few places get
a different shape; ancient written languages in PHOIBLE (Sanskrit) are dropped as in the atlas; `ç` reads as *kh*, not
*k*; a closing consonant that would double the next sound, or give *iy* / *uw*, is left out.
