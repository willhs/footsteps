---
id: core-areas
datasets: [crc806-core-areas]
type: ops
purpose: "How ice age Europe's people are gathered into core areas that change with the climate: the table, the arithmetic, the choices, how to rebuild and check it"
related: ["prehistory-population.md", "../research/0034-ice-age-clustering/research.md", "../guides/historical-rule.md"]
---

# Ice age core areas

The forager model spreads people smoothly by climate. Archaeologists find camps bunched in a few areas with thin land between. For
western and central Europe, 100,000 to 11,000 BCE, the map moves the model's people into those areas. Their number does not change.

- **Table:** `footsteps-web/lib/coreAreas.json`, written by `footstep-generator/core_areas.py` from the University of Cologne's
  published outlines and site lists (CRC 806, CC BY).
- **Step:** `coreAreas` in `CORRECTION_STEPS`, after the continental shares and before the ways of life
  (`footsteps-web/lib/coreAreas.ts`; ported in `footstep-generator/world_corrections.py` for the person cards).

## What it does

1. 85% of the studied region's people go to the year's core areas and 15% stay outside. Inside each part the model's own pattern stays.
2. Each period has its own areas. A period holds for its middle years and cross-fades into the next.
3. The gathering loosens from 14,000 BCE and is gone by 10,000 BCE, where HYDE takes over.
4. Outside the studied region nothing changes. Its edge fades over 150 km.

| Period (years ago) | Areas |
|---|---|
| 42,000–33,000, and used for earlier years | derived from the site list, at the published total size |
| 33,000–29,000 | published |
| 29,000–25,000 | published |
| 25,000–20,000 | published |
| 20,000–14,000 | none published: the areas before and after cross-fade |
| 14,000–12,700 | published (the larger of two outlines) |
| 12,700–11,700 | published (the larger of two outlines) |

## Choices and limits

- **85%** was measured at the glacial maximum and is used for every period.
- **Not covered:** Italy, the Balkans, eastern Europe and the rest of the world keep the smooth pattern, because the study did not
  cover them.
- **The thin land may be partly a gap in digging.** Research 0034 lists the counter-evidence.
- **It fits the sites because it is built from them.** No independent set of dated sites is large enough to test it.

## Rebuild and check

```bash
poetry run pip install xlrd
poetry run python footstep-generator/core_areas.py --check   # the derived-areas method, scored on the glacial maximum: 87%
poetry run python footstep-generator/core_areas.py
UPDATE_WORLD_CORRECTIONS=1 pnpm --dir footsteps-web test lib/worldCorrections
poetry run python footstep-generator/anthropology/build.py people --base https://footsteps.willhs.me
```

`lib/coreAreas.test.ts` checks that Europe's total holds in every modelled year, that the areas move with the climate, and that no step
between two images moves more than a third of the people. `tests/test_world_corrections.py` compares the port with the map cell for cell.
