---
id: core-areas
datasets: [crc806-core-areas]
type: ops
purpose: "How ice age people are gathered into clusters that change with the climate: mapped core areas in Europe, likely places elsewhere, the choices, how to rebuild and check them"
related: ["prehistory-population.md", "../research/0034-ice-age-clustering/research.md", "../guides/historical-rule.md"]
---

# Ice age core areas

The forager model spreads people smoothly by climate. Archaeologists find camps bunched in a few areas with thin land between. For
western and central Europe, 100,000 to 11,000 BCE, the map moves the model's people into those areas. In the rest of the world, where
nobody has outlined such areas, it gathers them at likely places. Their number does not change.

## Mapped Europe

- **Table:** `footsteps-web/lib/coreAreas.json`, written by `footstep-generator/core_areas.py` from the University of Cologne's
  published outlines and site lists (CRC 806, CC BY).
- **Step:** `coreAreas` in `CORRECTION_STEPS`, after the continental shares and before the ways of life
  (`footsteps-web/lib/coreAreas.ts`; ported in `footstep-generator/world_corrections.py` for the person cards).

### What it does

1. 85% of the studied region's people go to the year's core areas and 15% stay outside. Inside each part the model's own pattern stays.
2. Each period has its own areas. A period holds for its middle years and cross-fades into the next.
3. The gathering loosens from 14,000 BCE and is gone by 10,000 BCE, where HYDE takes over.
4. Outside the studied region people gather at likely places instead (below). The two blend over 150 km.

| Period (years ago) | Areas |
|---|---|
| 42,000–33,000, and used for earlier years | derived from the site list, at the published total size |
| 33,000–29,000 | published |
| 29,000–25,000 | published |
| 25,000–20,000 | published |
| 20,000–14,000 | none published: the areas before and after cross-fade |
| 14,000–12,700 | published (the larger of two outlines) |
| 12,700–11,700 | published (the larger of two outlines) |

### Choices and limits

- **85%** was measured at the glacial maximum and is used for every period.
- **The thin land may be partly a gap in digging.** Research 0034 lists the counter-evidence.
- **It fits the sites because it is built from them.** No independent set of dated sites is large enough to test it.

## Likely places in the rest of the world

`footsteps-web/lib/likelyPlaces.ts`, with its numbers in `likelyPlaces.json` (written by `footstep-generator/likely_places.py`).

1. A fixed pattern of waves over the globe marks some patches as likely, about 100 km across and unevenly spaced.
2. Most of the pattern turns with the sea level, which follows the climate. Patches grow and fade as the ice advances and melts, and a
   similar climate brings back similar places.
3. Each half-degree block sends 85% of its people to patches within 500 km, more to the larger patches and to richer country. The rest stay.
4. Four Australian refuges that Williams et al. 2013 found occupied right through 25,000–12,000 years ago are always likely then. The paper
   names regions, so their centres are approximate.

**Known:** how many people a district has (the forager model's figure). **Tuned to mapped Europe:** how clumped people are and how much
the clusters move. **Imagined:** where each cluster falls. Weighting places by rivers, coast and terrain did not find the real clusters in
Europe, so it is not claimed here.

**Assumed:** the rest of the world was as clumped as ice age Europe. Warm, rich country may have been less so; no measurement was found.

## Rebuild and check

```bash
poetry run pip install xlrd
poetry run python footstep-generator/core_areas.py --check   # the derived-areas method, scored on the glacial maximum: 87%
poetry run python footstep-generator/core_areas.py
poetry run python footstep-generator/likely_places.py
UPDATE_WORLD_CORRECTIONS=1 pnpm --dir footsteps-web test lib/worldCorrections
poetry run python footstep-generator/anthropology/build.py people --base https://footsteps.willhs.me
```

`lib/coreAreas.test.ts` checks that Europe's total holds in every modelled year, that the areas move with the climate, and that no step
between two images moves more than a third of the people. `lib/likelyPlaces.test.ts` checks the same for the rest of the world. `tests/test_world_corrections.py` compares the port with the map cell for cell.
