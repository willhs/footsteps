---
id: task-0053
type: spec
purpose: "Footsteps: nobody does a job before it existed: one dated list of what people do, checked for every region and year"
tags: [offload]
steady_task_id: 7a54ef3c-da2d-4781-993f-deb6b4a96a5e
offload: done
created: 2026-12-30
updated: 2026-12-30
size: M
---

# Footsteps: nobody does a job before it existed: one dated list of what people do, checked for every region and year

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

In the close-up, footsteps-web/components/footsteps/layers/peopleGen.ts gives each person a role from four fixed lists (BAND_ROLES, CAMP_ROLES, VILLAGE_ROLES, TOWN_ROLES). Two mistakes were fixed one at a time this month: a potter before the region had pottery, and a village herder where no herd animal had arrived. The other roles (for example weaver, milker, or any metalworker) have no such guard as far as I could see.

Verify these facts against the code first.

1. Make one table: each role, what has to have reached the region first, and where that date comes from. Reuse the dates and region rules the app already has (potteryFrom, arrivedAt, regionOf) and its way of recording sources. The two fixed cases become rows of the table.
2. For a role with no date in the app yet, add one only with a real published source that you have opened and checked. If you can't find one, leave the role as it is and list it in the report as unsourced. Never invent a date or a citation.
3. When a role isn't possible yet, the person gets one that is, chosen the same way every time, so the same place and year always shows the same people. People whose role was already possible must not change.
4. Check the things that follow from a role as well: tools held, animals and the day plan in lib/routine.ts.
5. Add a test that walks every region over the full range of years and fails if anyone has a role, tool or animal before its date. Show it failing with one row removed.

Report: which roles changed, where and in which years, with before and after counts, and a before and after picture of one place. Drawing speed must stay within 5% of main.

This repo is public: no private notes, addresses or names. Pushing main deploys. Don't rebuild the population data. Don't edit AGENTS.md, CLAUDE.md, .claude, .gent or .github/workflows.

## References

- Steady task: 7a54ef3c-da2d-4781-993f-deb6b4a96a5e
