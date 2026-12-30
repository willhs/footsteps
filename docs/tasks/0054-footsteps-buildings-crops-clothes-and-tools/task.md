---
id: task-0054
type: spec
purpose: "Footsteps: buildings, crops, clothes and tools in the close-up never appear before they existed there, checked for every region and year"
tags: [offload]
steady_task_id: 95a3c1bc-e10a-4dc9-b57e-2179ccb3ada9
offload: work
created: 2026-12-31
updated: 2026-12-31
size: M
---

# Footsteps: buildings, crops, clothes and tools in the close-up never appear before they existed there, checked for every region and year

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

Follows spec 0053 (people's jobs, one dated list). Do the same for the things drawn around them. If 0053 has landed, use its table and test; if not, keep to other files and use the same shape so the two join easily.

1. List what the close-up draws that has a first date: houses and roofs, walls and lanes, fields, crops and orchards, animals, hearths, pots, boats, footwear, cloth, metal, wheels and carts. Start with footsteps-web/lib (hearths.ts, avatarSpec.ts, townPlan.ts, close3d.ts) and components/footsteps/layers (fields.ts, peopleGen.ts). For each: what date and region rule it uses now, its source, or that it has none.
2. Fix the ones that are plainly wrong and have a real published source you have opened and checked. Reuse dates and sources already in the app first. Never invent a date or a citation: list unsourced ones in the report and leave them as they are.
3. When something isn't possible yet, draw what people there had instead, chosen the same way every time. Nothing that was already right may change.
4. Add a test that walks every region over the full range of years and fails if anything shows before its date. Show it failing with one date removed.
5. Report the changes with place, years, before and after counts, and before and after pictures of the clearest two. Drawing speed must stay within 5% of main.

This repo is public: no private notes, addresses or names. Pushing main deploys. Don't rebuild the population data. No restyling. Don't edit AGENTS.md, CLAUDE.md, .claude, .gent or .github/workflows.

## References

- Steady task: 95a3c1bc-e10a-4dc9-b57e-2179ccb3ada9
