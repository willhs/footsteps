---
id: task-0055
type: spec
purpose: "Footsteps: a shared link always opens the same view, including old links and broken ones"
tags: [offload]
steady_task_id: 89186fe7-69f8-411c-a8ab-331ae225f9bd
offload: done
created: 2026-12-31
updated: 2026-12-31
size: M
---

# Footsteps: a shared link always opens the same view, including old links and broken ones

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

A link is how other people first meet Footsteps. The address carries place, zoom, year and switches (?year=, lat, lon, zoom and the flags), read and written in components/footsteps/mapState/usePage.ts, lib/flags.ts, lib/flagChoices.ts and components/ui/useFeatureChoices.ts. Earlier faults include close-up links that opened on an empty view.

Verify against the code first, and read what specs 0034, 0045, 0047 and 0050 settled.

1. Test the round trip: for many generated views (every zoom band, both sides of year zero, the date line, the poles, each flag), writing the address and opening it gives the same view, within a stated rounding. Copying it again gives the same address.
2. Collect the link shapes used in the repo's own docs, scripts and git history. Each still opens the view it meant, or falls back in a way you state.
3. Bad input (missing, out of range, text for a number, repeated or unknown keys, a flag since removed) opens the nearest sensible view. Never an error, a blank map or an endless spinner.
4. Back and Forward return to the previous view, and moving the map doesn't fill the history with entries.
5. Put reading and writing in one module if they are still apart, with nothing else touching the address.

Check the main cases in a real browser at phone and desktop size, and include pictures of two. The first load must not get slower or bigger. This repo is public: no private notes, addresses or names. Pushing main deploys. No restyling and no population data rebuild. Don't edit AGENTS.md, CLAUDE.md, .claude, .gent or .github/workflows.

## References

- Steady task: 89186fe7-69f8-411c-a8ab-331ae225f9bd
