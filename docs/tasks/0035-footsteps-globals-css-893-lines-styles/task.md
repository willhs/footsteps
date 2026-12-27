---
id: task-0035
type: spec
purpose: "Footsteps: globals.css (893 lines), styles live with their part, dead ones go"
tags: [offload]
steady_task_id: 9934cd6e-9012-4ed2-83a5-c02f296f9bbf
offload: work
created: 2026-12-26
updated: 2026-12-26
size: M
compute: light
---

# Footsteps: globals.css (893 lines), styles live with their part, dead ones go

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

footsteps-web/app/globals.css is 893 lines holding styles for the map, cards, timeline, phone sheet and about page. The HUD was redrawn on 26 Dec 2026, so some rules probably style things that no longer exist.

Find rules nothing uses, checking class names built in code and those used by the map library, not only plain text matches. Delete them. Move the rest next to the part they style, using the way the repo already does it. Leave only page defaults and shared colours and sizes in globals.css, and use those shared values where the same number or colour is typed again.

No visible change. If a browser runs here, compare the computed styles of every element on the main page, each card, the phone sheet and the about page before and after, at desktop and phone widths, light and dark if both exist. If not, say so and leave the picture check to home.

Add a size limit for globals.css and a check for unused class rules, each proved by planting a failure. Report CSS size before and after, sent and unpacked.

Limits: no data/ folder or live site here. Don't edit .github/workflows. No secrets, no deploys.

## References

- Steady task: 9934cd6e-9012-4ed2-83a5-c02f296f9bbf
