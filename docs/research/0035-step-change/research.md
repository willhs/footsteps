---
id: research-0035-step-change
type: research
purpose: "Where a step change for Footsteps could come from: be dealt a random life instead of looking for one, the cheap test of it, two runners-up, and what a month of small steps bought"
date: 2026-12-26
created: 2026-12-26
updated: 2026-12-26
tags: [research, strategy, product]
related: ["philosophy/vision.md", "ops/first-visit.md", "ops/close-up-alive.md", "research/0018-strategic-overview-2026-11/research.md"]
---

# Where is the step change?

**Recommendation: stop asking the visitor to find someone. Deal them a life.** It is the best cheap bet, not a proven one: spend 15
minutes and $0 on the first step of the test before building anything. If it fails, test "stand still" next.

Tags: [measured] in this job, [sourced], [guess].

## The shift

Today you open on a globe of lights and it is up to you to find a person. Instead, one button: *be someone*. It draws one birth at random
from the roughly 92 billion between 100,000 BCE and 1900 CE, flies you there, and says who you are in a few short lines. Press again for
another. Each life leaves its light on the globe, so your own lives slowly draw the map of where people have been.

**Why it could be a step change.** Footsteps knows *how many people were where, and when* far better than how life in one place
differed from the next. A random draw leans on the strong part. In 20,000 simulated draws, 64% were farmers and 30% were in South Asia;
ten in a row gave a median of six different mixes of region and way of life [measured, `deal_lives.py`].

**What it could replace:** the three first-visit hints, the "someone in view" card, the paid "Imagine their day" call, and arriving at
empty ground (if draws come from groups the map really draws). The globe stays, for exploring.

## What must be true, and the case against

The belief: **after the first few lives, Will wants another.** Against it:

- **It exists.** [Any Human Ever](https://anyhumanever.com) deals random lives and got [662 points on Hacker News](https://news.ycombinator.com/item?id=49550698);
  [Born Then](https://bornthen.life) does it from 1 CE. People want this; that doesn't mean Footsteps should build it. What Footsteps
  could add is arriving in the place, among everyone else alive then.
- **Lives may feel the same.** By way of life alone, ten draws hold only two kinds [measured]. "A farmer again" is either the point or a bore.
- **It bends the vision**, which calls everyone who ever lived "context, not the picture". That is Will's to reopen. Drawing only from people
  alive in the slider's year would keep to it.
- **No age at death.** [Research 0006](../0006-life-course/research.md) says not to show one, so the most moving line is off the table.

## The test

1. **Will, 15 minutes:** deal lives on Any Human Ever until bored. Stop here if ten feels like too many, or if it is all Will wants: then
   use it, don't build it.
2. **An agent, same day, no app changes:** a plain page of ten lives from `deal_lives.py`, a few labelled lines each, each linking to today's map
   at that place and year. Check by hand that every link opens on people.
3. **Will, 15 minutes each, either order:** that page, and today's site from its front door.

**It passes** if Will finishes the ten, wants more, and prefers it to the front door. **It is wrong** if any of those fails, or if Will has not
gone back unasked within three days. A failure rules out short dealt lives on a map, not richer visits.

## The three compared

| | **Be dealt a life** | Stand still while time runs | Live one day, making choices |
|---|---|---|---|
| You notice | You start as someone | One spot at eye level: ice, forest, camps and fields come and go | You guess, choose, and the record answers |
| Replaces | Hunting for people by zooming | Scrubbing the globe | Person cards and seven opt-in flags |
| Cheapest test, $0 | Above | A page for six places, using the 19 ground paintings already made; half a day [guess] | Three text visits in a row; half a day [guess] |
| Proved wrong by | Boredom before ten | Skipping ahead, or only liking hand-picked places | The third visit feeling like the first |
| Evidence for | Others' success with it | A typical spot has 7 moments; two spots match 3% of the time [measured, `places_over_time.py`] | Followed days already work |
| Why not first | (Recommended) | A close second, and it fits the vision better. But 71% of steps before 10,000 BCE have less than one band there, a third of spots only ever show one landscape, and I found no sign that people want it | "Hours spent on food" has two answers for the whole world, 4.0 and 4.3 [measured]; and it is close to the tour Will removed |

Also dropped: painted or generated scenes in place of the 3D close-up. They improve the picture, not what you learn.

## What the last month bought

217 commits since 26 November, sorted roughly by subject line: 63 docs, plans and reviews; 59 structure and checks; 38 accuracy and speed;
57 you could see, fixes included [measured]. The map is more correct, easier to change, and shows its first people in 3.0 s instead of 7.3 s on a
simulated phone. What a visit *is* did not change: you look down at lights, then at name tags from above.

**Fix first, whatever is decided.** All seven links for judging Follow, wild herds and sound now open on ground with no people or animals in view;
five say so on screen [measured on prod, 26 December]. Those prototypes can't be judged until the links are moved. The likely cause is the 25
December change that thinned sparse groups [guess].

## Pause until the test is read

New close-up scenery (the five unbuilt ideas in [close-up-alive](../../ops/close-up-alive.md)), more person-card rows, and names for places without
writing. Keep the bug hunt. Still look at the seven waiting flags: if this wins, Follow and sound could join a dealt life.

## Assumptions to reopen

- **"More realism up close makes it feel real."** I found no test of it here. Across 83 studies, picture and sound quality raised the sense of presence less than body
  tracking, stereo and a wide view ([Cummings & Bailenson](https://vhil.stanford.edu/publications/immersionpresence/how-immersive-enough-meta-analysis-effect-immersive-technology-user)) [sourced].
- **"The visitor picks the place and year."** I found no decision behind it; it is just how a map works.
- **"New looks wait behind a flag for review."** Seven are waiting, the oldest since 29 November.

How this was reached and what was ruled out: [decisions.tsv](decisions.tsv).
