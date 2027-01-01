---
id: guide-historical-rule
type: guide
purpose: "How to add or change a rule about the past (who lived where, how, and when): one good example and the check that fails on each miss"
---

# Changing a historical rule

A rule about the past has **one owner**, a table beside its citations. The map, the person cards and the captions all read it.

**Copy this:** first settlement of islands. The table is [`lib/firstSettlement.json`](../../footsteps-web/lib/firstSettlement.json)
(box, first year, source). [`firstSettlement.test.ts`](../../footsteps-web/lib/firstSettlement.test.ts) checks places that must
empty **and places that must not** (every box change needs both: `0ed98b2` split the Bahamas box because it took northern Cuba).

| Step | Where | If you miss it |
|---|---|---|
| Put the rule in its table, with a source; name every threshold | `footsteps-web/lib/` (ways of life: `waysOfLife.ts`; year sources: `provenance.ts`) | review only |
| Test a place inside and a neighbour outside, a year before and after | the table's `.test.ts` | review only |
| A new correction to the map is a step in `CORRECTION_STEPS` | `components/footsteps/hooks/correctWorld.ts` | the step does not run |
| Port it to Python, for the person cards | `footstep-generator/world_corrections.py` | `test_world_corrections.py` |
| Refresh what Python reads | `UPDATE_WORLD_CORRECTIONS=1 pnpm --dir footsteps-web test lib/worldCorrections` | `lib/worldCorrections*.test.ts` |
| Rebuild the card atlas, and any published image built from the table (bump its `version`) | `footstep-generator/anthropology/build.py`; [grid-images](../ops/grid-images.md) | `test_anthropology.py` (cards against map); images: no check |

Never copy a rule's words or numbers into a caption or a second file: derive them from the owner.
