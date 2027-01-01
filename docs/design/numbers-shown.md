---
id: design-numbers-shown
type: design
purpose: "Every number and date the app shows a visitor: where it comes from, how it says how sure we are, the one rule that words it (lib/estimate.ts), and the wording suggested for Will to judge"
updated: 2026-12-27
---

# Numbers and dates on screen

A figure must never look surer than its evidence. `footsteps-web/lib/estimate.ts` is the one owner of rounding, ranges and
hedges; `lib/guards/rawNumbers.test.ts` fails when another file words a number itself.

## The rule

| What kind of figure | How it is written | Functions |
|---|---|---|
| Counted, or a figure a source gives | As it is | `exactCount`, `yearsAgo`, `years`, `kilometres` |
| Estimated or modelled head count | Two significant figures after a hedge (≈, ~, "about"). Under one person says so, never rounded up to 1 | `approxPeople`, `headCount`, `peopleNotDrawn`, `shortCount` |
| World total | The unit that reads shortest (thousand, million, billion). HYDE and UN totals keep up to three figures | `populationLabel`, `worldPeople` |
| Range | Low–high. Only where high and low are one figure (measured) is one shown | `populationRangeLabel`, `datedRange`, `roughYearsAgo` |
| Date where people are modelled (before 10,000 BCE) | Nearest 100 years, everywhere but the marks on a time scale | `calendarLabel`, `agoLabel`; `scaleYear` for scale marks |
| No data (not a number, or a negative count) | "no estimate", "no date" | `NO_ESTIMATE`, `NO_DATE` |
| How far to trust a source | A word: Fair, Rough, Very rough, Illustrative | `agreement`, `CONFIDENCE_LABEL` |

Whose counts a year shows, and whether that is measured or modelled, stays with `lib/provenance.ts`.

## What is shown

"How sure" is what a visitor can see or open. **None** marks a figure with no hedge near it; each has a suggestion below.

### Time bar and notes above it

| Figure | Comes from | How sure it says it is |
|---|---|---|
| Years ago, calendar year, the hover year, the screen-reader value | The slider | Nearest 100 before 10,000 BCE, with "modelled" |
| Tick labels ("100k BCE" to "Today") | Typed, `lib/timeScale.ts` | An axis, not a claim |
| World population | `PEOPLE_TOTALS`: HYDE 3.5; GHS-POP with UN totals; the pre-HYDE model's low and high | "~"; a range and "modelled" before HYDE; "rough" 1950–1970; "estimated" between data years |
| Sea level ("sea −120 m") | Spratt & Lisiecki 2025 | **None** on the figure; source on hover |
| Named moments and their "N years ago" | `lib/moments.ts`, a cited source each | Source on hover. **None** on the date |
| Ice sheet note: age in ka, area in million km² | PaleoMIST 1.0 | Source and "a reconstruction, not an observation" on hover |
| Past water note: ka BP windows, "app years", people not drawn | Scenario files in `public/pastwater/` | "Modelled scenarios"; "about" on the people |
| Adjusted spread note | `lib/adjustedSpread.ts` | "modelled on HYDE" |
| The old bar (`?bar=old`) | As above | As above |

### Place card (hover and click)

| Figure | Comes from | How sure it says it is |
|---|---|---|
| People here, clicked group's people | The year's population image; the settlement model | "≈"; "modelled" in the title before HYDE |
| "in a ~10 km square" | Cell size | "~" |
| Cropland and grazing % | HYDE 3.5 land use | "HYDE land use" on hover; row marked modelled. **None** on the figure |
| Temperature, rain, "cooler than today" | Beyer et al. 2020 | Row marked modelled on hover. **None** on the figure |
| Largest settlement, its block, a named city's cap | `lib/rankSize.ts`, Reba cities | "≈", "~"; "assumed (imagined)" on hover |
| Regional group | `lib/regionalGroup.ts` | "≈"; "its edge is imagined" |
| "and N more" language families, "recorded about 1500" | Glottolog | Counted; "about" |
| "Spreading: … from about …" | `languages_expansions.yaml`, cited | "from about", "disputed", "cited, not all verified" |
| Ice row: age in ka | PaleoMIST 1.0 | Source on hover |
| Painted picture's basis: temperature | Beyer et al. 2020 | "imagined" tag, "A painted guess from" |
| Nearest dated site: km, year range, number of dates | Radiocarbon dataset (`lib/evidence.ts`) | Lab years with method; "marine or reservoir-uncertain" |
| Coordinates ("41.9°N 12.5°E") | The pointer | Exact |

### Person card, follow a day, map labels

| Figure | Comes from | How sure it says it is |
|---|---|---|
| Age on the card and the portrait's label | Modelled age structure, drawn per person | "about"; "individual speculative" behind ⓘ |
| Group size ("Band of 30") | Settlement model | Sentence says "about"; the fact row **None**; card headed "imagined" |
| "3,000 drawn" | Marks drawn | Counted |
| Walk ("about 2 km from camp") | `lib/routine.ts` | "about"; "pattern modelled, day not known" |
| Household and group rows | Imagined around 4.5; the model | "Modelled · the ethnographic present is not the past". **None** on the figure |
| Recorded camp sizes, moves a year, community size, record year | D-PLACE | "Recorded for the …", "about" |
| "Gathered with ~165", "Knew of ~840" | Hamilton et al. 2007 | "~", "Modelled · sizes from recorded foragers" |
| "N km away" (where a name's sounds come from) | Distance to the language's point | **None** |
| "sounds of N … languages" (a name older than any language we can name) | The languages pooled for that macroarea | Counted; "modelled" |
| Day story times | The day API (task 0028 owns it) | "Speculative" |
| Follow-a-day clock and "role, 34" | The sun clock; the drawn age | "Imagined day, modelled pattern"; **None** on the age |
| Name tags ("potter, 34") | The drawn person | **None**; the person card says imagined |
| Town labels ("~450k") | Reba cities, allocated | "~" |
| Dwelling: households a roof, group or town size | Settlement model | "about", "a guess" |
| Other humans: last seen, site ages, band size | `lib/otherHumans.ts`, checked sources | "about", "~", "at least"; "Imagined" for bands |
| Time-of-day dial | The visitor's choice | Exact |

### "How we know this", About, debug

| Figure | Comes from | How sure it says it is |
|---|---|---|
| "~10 km squares", "4–5 people", "about 15" and the like | Typed prose, `lib/howWeKnow.ts` | Hedged in the sentence, under Measured, Modelled or Imagined |
| Each source line: world range, years between data years, sea level ± 1σ | `lib/estimatePanel.ts`, `population_estimates.json`, `climate_series.json` | A trust word per line |
| Place notes: first settlers by, first towns, island people, region totals, HYDE's known errors | `firstSettlement.json`, `firstCities.ts`, `missingIslands.ts`, `regionTotals.ts`, research 0015 | Source on hover; "~" on the people |
| Zoom and mark count | The view | Counted |
| Years on the About page | `lib/aboutText.ts`, `lib/datasets.ts` | Typed, with the dataset named |
| Frame rate (`?fps`) | The browser | Debug only |

## What the check covers

It reads the types of `app/`, `components/` and `lib/`, and fails on a number-to-words method outside the owner, a number set
into words next to a unit or a hedge, or a head count set into words at all. It does not see a number shown bare with a name
that says nothing of people (an age beside a role), numbers typed into prose, or text that comes from a data file or the API.

## Wording for Will to judge

1 to 12 are not applied: they change what the app says, not how one rule rounds it. 13 is already in, because an edge case
needed some words; change them if they are wrong.

1. **World total.** "~516 million" for 1500, while published estimates run 425–540 million. "~520 million", or the range?
2. **Person card fact rows.** "Band of 30" → "Band of about 30"; "Household of 5" → "Household of about 5".
3. **Bare ages.** Name tags and the follow-a-day caption say "potter, 34" for an invented age.
4. **Sea level.** "sea −120 m" → "sea ≈ −120 m".
5. **Climate row.** "12.3 °C, 560 mm rain" → "about 12 °C": a palaeoclimate model is not good to 0.1 °C.
6. **Ice areas.** "2.13 million km²" → one decimal.
7. **Past water.** "(app years -5000 to -2000)" shows internal years; say BCE and CE.
8. **Australia note.** "moved toward ~935,000" is the middle of 0.77–1.1 million; say the range.
9. **Moment dates.** "52,000 years ago" for a contested date → "about".
10. **Dated sites.** Calibrated years to the year ("12,347–11,802 BCE") → to the nearest 50.
11. **Year 0.** The bar said "0 CE" for HYDE's 0 AD; no calendar has a year 0. Fixed 27 Dec 2026: every date reads it as "1 CE" (`lib/estimate.ts`).
12. **Two year styles.** "2100 BCE" on the bar, "2,100 BCE" on dated sites; "1190-1290" with a hyphen, other ranges with a dash.
13. **New words, seen only on bad data.** "no estimate", "no date", "an unknown number of people are"; and "No one",
    "Under 1 person" where a clicked group holds none or less than one.
