---
id: task-0033-findings
type: note
purpose: "For Will: what the claims check found in the hand-written fact files on 27 December 2026, what it does not judge, and what could not be run"
tags: ["claims", "sources", "anthropology"]
---

# What the claims check found (for Will)

`footstep-generator/claims_check.py` read 216 claims in seven hand-written files on 27/12/2026 and found **7 problems**.
No fact was changed and no source was added. The test suite now fails only if a rule finds more than it did that day
(`footstep-generator/claims_baseline.json`).

## The 7 findings

| # | File and entry | What is wrong | What you could decide |
|---|---|---|---|
| 1 | `deep_past.yaml`, `africa_msa` | The toolkit starts 320 ka BP and only *H. sapiens* made it, but `arrivals.yaml` has no *H. sapiens* before 315 ka BP (Africa's `early` date). The entry's own source note says "at least 295 to about 320 ka". | Which is right: move one date, or add other makers. |
| 2 | `bands.yaml`, `denisovans`, range 2 | The "hinted" Wallacea and New Guinea bands lie wholly outside the Denisovan box in `arrivals.yaml` (75–135°E, 10–56°N). | Widen that box, or accept that the DNA-only range is not in it. |
| 3 | `bands.yaml`, `luzonensis` | `arrivals.yaml` `other_hominins` has no *H. luzonensis*, though the app (`lib/otherHumans.ts`) and the bands both draw it. | Add it there with a sourced last date and box. |
| 4 | `bands.yaml`, `denisovans` | 10,000 people: "none: there is no census estimate". | Already labelled a guess. Keep, or find a source. |
| 5 | `bands.yaml`, `floresiensis` | 500 people: "none: no estimate found". | Same. |
| 6 | `bands.yaml`, `luzonensis` | 1,000 people: "none: no estimate found". | Same. |
| 7 | `time_use.yaml`, `daylight_hours` | 12 h, computed from the latitude, with no citation. Every Agta hour in the table is a share of it. | Cite a day-length method, or accept that the computation is its basis. |

## Looked at and not counted

- **Quechua** has two rows with different start dates on shared ground (`quechua-wari`, `quechua-inca`). Their areas differ, so
  the check reads them as two waves, not two accounts. It counts different dates only when two rows cover exactly the same area
  and, for language starts, their date ranges do not meet. Two `arrivals.yaml` regions with exactly the same box must give
  identical dates.
- **Overlap by design** is not a contradiction: in `arrivals.yaml` the first matching box wins, and neighbouring toolkits in
  `deep_past.yaml` overlap and fade into each other.
- **No dates or no place, by design.** The 34 `demography.yaml` and 8 `time_use.yaml` claims are about a way of life, not a
  time or a spot; the five `bands.yaml` claims take their dates from elsewhere; the three disputed language rows draw no area.
  The check does not flag these. If you want every claim dated and placed, these files need new fields first.
- **Our own editorial choices** count as sourced when they say they are ours: the demography age shares cite our research note
  beside a paper, and `sampling.tail` and `sampling.early_farmer_window_years` say "Editorial" in their basis.
- **Sourced but unconfirmed:** three `deep_past.yaml` entries are marked `could_not_verify`. They name their papers.

## What the check cannot see

It checks that a source is named, not that the source says what the entry says. "A place that exists" means valid
coordinates with ground in them (today's land, or shelf the ice age left dry), not that the box is the right one. It reads
only the seven YAML files: facts typed into Python or TypeScript (food, fauna, past water, the map's corrections) are not
covered, nor are the habitat rules of `arrivals.yaml`, whose guesses `tests/test_prehistory_sources.py` already allows.

## Unused paths deleted, and why each was unused

Each is a fallback or default that nothing reached. For the sign tables the proof is the output: had one of these
fallbacks ever supplied a sign, the table built without it would raise or differ, and `scriptGlyphs.json` is byte for
byte the same.

| Where (before the split) | What went | Why it was never used |
|---|---|---|
| `script_glyphs.py`, `tibetan` | `or table["ʔ"]` for a consonant with no sign | every consonant finds a sign or a near one |
| `tibetan`, `abugida` | `or ""` after a vowel sign | every vowel but the inherent ones finds a sign |
| `abugida` | `or alone["a"]` for an independent vowel | every vowel finds its own or a near one |
| `cuneiform` | `or signs["A"]` for a lone vowel | A, E, I and U all have a sign |
| `han` | `or table["a"]` for a lone vowel | a, e, i, o and u are all in the table |
| `old_persian`, `linear_b`, `cherokee`, `cree`, `hiragana`, `ethiopic` | `""` when a lone vowel has no sign | each script has a sign for every vowel it asks for |
| `build.py`, `build` and `hyde_cells` | `images` defaulting to `Images()` | every caller (`main`, `refresh_people`, the tests) passes its images |
| `build.py`, `number` | catching `TypeError` | it gets text or nothing from the workbook, and nothing returns first |

The `FAMILIES` table became each entry of `SCRIPTS`, so the test that its keys matched the tables went too: they cannot
differ now.

## What could not be run here

This machine has no `data/` folder, so none of these ran: a real `build.py` or `build.py people`, `deep.py`,
`languages.py`, or `script_glyphs.py --fonts` against Google Fonts. The split was checked instead by running both scripts
before and after on made-up images and datasets with a fake network: every output was byte-identical. The one difference
was the reworded message for a land cell gone from the images. `deploy/budgie/api/anthropology.json.gz` was not rebuilt.
