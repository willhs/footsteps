---
id: task-0050
type: spec
purpose: "Find the part of the code that makes every change hardest, and fix that one part: the URL flags"
tags: [architecture, flags, maintenance]
related: ["./plan.md", "../../ops/flags.md"]
created: 2026-12-30
updated: 2026-12-30
---

# Find the part of the code that makes every change hardest, and fix that one part

## Goal

Measure which one module costs the most future edits, give it a deeper and simpler interface, and prove nothing on screen changed.

## Scope

**Must do**

1. Measure the last 30 days of history: which files change most, change together, and needed follow-up fixes. Read the December
   architecture reviews and what was built from them.
2. Pick one module and say why it beat the next two.
3. Refactor in small commits that each pass the tests, with the world and the close-up the same.
4. Add one cheap check against the old shape, if a simple one exists.
5. Redo one past change on paper: files touched then and now.

**Won't do:** change facts, wording, world data or the deploy workflow; build population data; hunt for bugs.

## Success criteria

- [x] The choice rests on measured history and names the two runners-up ([plan](plan.md))
- [x] Every address, live switch and page head gives the same answers before and after
- [x] The existing snapshot, claims and Python-port tests pass
- [x] A check fails when a flag is listed by hand again
- [x] One past change redone, files counted

## References

- Steady task: b23d8867-f4bf-4890-8323-13c374985e09
- [Architecture review](../../research/architecture-review-2026-12/research.md), [map layers review](../../research/0032-map-layers-architecture-review/research.md)
- [Flag audit](../0034-footsteps-list-every-flag-delete-the/audit.md)
