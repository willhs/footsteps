---
id: research-0005-time-use
type: research
purpose: "What time-use studies say about a day by way of life, how to feed it to the day API, and a 'day clock' visual concept"
date: 2026-11-14
---

# Time use: grounding "Imagine their day"

## Question

"Imagine their day" (`deploy/budgie/api/day_api.py`) is generated from place, year, density and way of life. Which measured time-allocation figures can ground the schedule, and how should they reach the prompt?

## Premise check

| Task note | Found |
|---|---|
| Daily schedule is a human constant | True: [human-constants.md](../../philosophy/human-constants.md). |
| Day API is purely generated | True. `prompt()` passes facts and atlas record only; no hours (`day_api.py`). |
| No time-use file exists | True. Created `footstep-generator/anthropology/time_use.yaml`. |
| Studies listed give usable numbers | **Only partly.** In this session I could read secondary summaries for Lee (!Kung) and Dyble 2019 (Agta) only. Hadza, Tsimane, Ache, Machiguenga and pastoralist hours were not extracted, and I did not open any primary paper. |

Confidence: every figure in the YAML is tagged `check: secondary` (seen in a press release or review quoting the paper) or empty. Nothing is verified against a primary table. **Do not show these numbers to users as fact until someone reads the papers.** This is the main limit of this note.

## What is solid

- **Foragers do not work all day.** Food getting is a few hours: Lee's !Kung ~2.2-2.4 h/day on food alone, ~6 h on a working day, ~2.5 working days/week [secondary]. Counting processing, tools and housework, Lee gets 44.5 h/week for men and 40.1 for women (~6 h/day) [secondary]. Critics (Harpending, Wandsnider) say Lee's diet and calorie figures flatter !Kung well-being, so treat it as a lower bound for a good year.
- **Leisure is large in daylight for Agta**: ~30 h/week, with ~24 h out-of-camp work and ~20 h domestic chores. Farming Agta do ~30 h/week of work against ~20 for foragers [secondary, Dyble et al. 2019: 10 camps, 359 people, 6am-6pm sampling].
- **Horticulture raises return per hour, not hours** (Kraft et al. 2021 Science, read 2026-12-12: across societies 4.1 h vs 4.5 h a day of all subsistence work, 2,162 vs 729 kcal/h, horticulturalists vs hunter-gatherers; Hadza vs Tsimane compared on return rates only) [read].

## What varies

- **Definition of work.** Food getting only, food plus processing, or all chores. Do not add across studies.
- **Method.** Spot-check observation (Agta, daylight only) against interview recall (Tsimane) against full-day follow (Hadza).
- **Season and setting.** Ache work fewer hours at a settlement than on forest treks. Seasonal calendars exist but no hours were extracted.
- **Observation era.** All are 20th-21st century groups under contact. They are analogues for deep prehistory, not records.
- **Farmers.** The only farming figure here is from foragers who took up farming. Ancient peasants, pastoralists and city dwellers have no row.

## Sex and gender

Following commit `4a654a6`, no figure in the YAML is split by sex and the prompt must not be. Lee and Dyble do report differences (e.g. women moving from chores to field work); they sit in `sex_note` as context. If we later want to show roles, it needs a sourced, varied set (D-PLACE/SCCS), per [human-constants.md](../../philosophy/human-constants.md).

## Feeding it to the day API

1. Add a loader for `time_use.yaml` beside `atlas.py`. It selects the way of life already computed (`foraging`, `farming`, `herding`, `mixed`; `fishing` falls back to forager).
2. In `prompt()`, add `facts["typical_adult_time_use"]` only for rows with a value: `{"food_getting_h": "about 2-6, typically 4", "leisure_h_daylight": ...}` plus a one-line source tag. Omit nulls so the model is not invited to invent them.
3. Add to `SYSTEM`: "Make the schedule's proportions consistent with typical_adult_time_use; do not invent hours it does not give." Bump `PROMPT_VERSION` (cache key) to 3.
4. Add the study names to `grounded_in` so the card's "what we actually know" panel can cite them.
5. For people with no row (herding, cities, children, elders), say nothing quantitative; the existing uncertainty note covers it.

Cost: about 100 extra input tokens per generation; negligible against the daily cap.

## Day clock concept

A 24-hour ring on the card, drawn from the same record as the text:

- Arcs for food getting, domestic, leisure, sleep; arc width = hours; **solid** fill where measured (a cited row), **hatched** for the model's filling of the gaps, in line with the measured/modelled/imagined rule in [vision.md](../../philosophy/vision.md).
- Range shown as a soft edge on each arc (lo..hi).
- Hover an arc: the study and number. The schedule entries sit around the ring at their times.
- Empty rows stay grey and say "unknown", not zero.

## Gaps and next steps

1. Read the primary tables (Lee 1979, Hawkes et al. 1997, Marlowe 2010, Gurven's Tsimane papers, Hill 1985, Johnson 1975, Dyble 2019) and move `check` to `read`. Size: M.
2. Find pastoralist and peasant studies (Turkana, Maasai, historic European farm labour). Size: M.
3. Sleep (Yetish 2015) and childcare hours.
4. Then wire the loader and prompt change above. Size: S.

## Sourcing pass, 2026-12-10

Every figure in `time_use.yaml` and `lib/wardrobe.ts` re-checked against papers found with OpenAlex, and read where open. Never from memory.

**Read in full or in the part that holds the number**

| Source | What was read | Result |
|---|---|---|
| Dyble et al. 2019, doi:10.1038/s41562-019-0614-6 (author manuscript, LSHTM) | Results text, Methods, Fig. 2a-b | Time is reported as **shares of daylight time, not hours**. The yaml's hours moved with a named `daylight_hours` (12.0, computed for ~17°N: not from the paper). |
| Yetish et al. 2015, doi:10.1016/j.cub.2015.09.046 | Summary, Results "Sleep Duration" (PMC4720388) | Sleep 5.7-7.1 h (mean 6.4), sleep period 6.9-8.5 h, Hadza, San, Tsimane. |
| Collard et al. 2016, Bouzouggar et al. 2007, Frei et al. 2015, O'Sullivan et al. 2016, Stevenson & Dee 2016 | Open full texts | See wardrobe table below. |

**Corrected**

- Agta domestic chores 24.0% of daylight = 2.9 h (kept) but the 2.0-3.5 h range had no source; now 2.4-3.3 h (the two adult group means).
- Agta leisure: the yaml's 4.3 h / 3.0-6.0 h was the all-camp mean from a press release. The paper's leisure **includes sleeping, resting and playing**, and falls as a camp farms more (beta = -0.185, P = 0.031), so the forager figure is the three least-farming camps: **4.9 h (4.5-5.4)**, and the farming one is **3.4 h (2.7-4.3)** (was null, "size not read").
- Agta farming work: 4.3 h kept (35.7% of daylight in the four most-farming camps); range 3.0-5.5 had no source, now **4.0-4.7**. The "about 1.4 h a day more" is **1.0 h** between those camps and the least-farming ones (1.6 h across the paper's full 0-80% regression). `routine.ts` `FOOD_GETTING_HOURS.farming` follows.
- Awake hours: 16 [14, 17] `recalled` became 16.3 [15.5, 17.1] `read` (24 h minus the sleep period); `routine.ts` now takes `AWAKE_HOURS` = 15.5-17.1 (was a hand-typed 15-17). Sleep 6.4 h [5.7, 7.1] added to `human_baseline`.
- Kraft et al. 2021: the DOI used (10.1038/s41562-020-01002-7) is a **different paper** (Hadza GPS movement). The claim probably belongs to Kraft et al. 2021 Science, doi:10.1126/science.abf0130; its abstract does not say it. Row marked `unverified`. 2026-12-12: the full text (author copy on Gurven's lab site) was read; the claim is there as a cross-society comparison, so the row is `read`, with the numbers in its basis and food_getting left null (the paper's "subsistence" includes processing, tools, eating, water and firewood).
- Hawkes, O'Connell & Blurton Jones 1997: DOI and pages added (10.1086/204646, 38:551-577); still not opened.
- wardrobe.ts cites: Egtved "~1370 BC / short-sleeved" is not in the paper (circa 3,400 years old; short corded skirt and short blouse); Beck "~1200-900 BC" is not in the title ("late 2nd millennium BC"); Hoffmann is 115-120 ka; Ötzi's coat is sheep and goat, the hat brown bear.
- Gilligan 2010 and Henshilwood 2004 were marked `checked` on the title; the claim (draped-then-fitted; ~75 ka) is not in anything that could be read, so both are now `unverified`. Collard and Wales (read) carry the clothing claim; `up-hot` cites Bouzouggar instead of Henshilwood for its beads.

**Left unverified (and why)**

- Lee 1979 (!Kung 2.2-2.4 h, ~6 h working day, 44.5/40.1 h a week): a book; no open text. Hawkes 1997 (Hadza 4-6 h): paywalled. They sit under the foraging `food_getting` 4.0 [2.2-6.0], which stays `secondary` because only the Agta end (2.7-3.6 h) was read. Needs someone with library access.
- Johnson 1975, Hill et al. 1985: not opened. (Kraft 2021 Science was read on 2026-12-12.)
- wardrobe.ts: Gilligan 2010, Henshilwood 2004's date, Vogelsang-Eastwood 1993, Rudenko 1970, Anawalt 1981 (the Sunghir beads, Natufian headgear and dates, Hallstatt, Roman women's dress, Han robe, Inuit and bark-cloth sources were replaced with read ones on 2026-12-12; see docs/ops/avatar.md). The year bounds (`era`) of 23 of the 28 rows rest on a general reading or a chosen split and say so; the cold, glacial and tropics latitude cutoffs, the under-5 age and the face-paint chances are named `unverified` modelling choices.
- The `east-asia` row's wide-sleeved robe from 2000 BCE is probably too early (the Han cut); fixing it needs the Han article read.

## Sources

- Dyble et al. 2019, Nat Hum Behav, doi:10.1038/s41562-019-0614-6; [Cambridge summary](https://www.cam.ac.uk/research/news/farmers-have-less-leisure-time-than-hunter-gatherers-study-suggests)
- Lee 1979, The !Kung San (via secondary summaries, e.g. [Original affluent society](https://www.wikipedia.com/wiki/Original_affluent_society))
- Kraft et al. 2021, Science 374:eabf0130, doi:10.1126/science.abf0130 (the earlier doi:10.1038/s41562-020-01002-7 was a different paper; full text read 2026-12-12)
- Hawkes, O'Connell & Blurton Jones 1997, Curr Anthropol 38 (not read)
- Johnson 1975, Ethnology; Hill et al. 1985; Gurven & Kaplan 2006 (not read)
