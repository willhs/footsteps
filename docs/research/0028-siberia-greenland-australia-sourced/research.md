---
id: research-0028-siberia-greenland-australia-sourced
type: research
purpose: "The three gaps research 0026 left unverified (Siberia ~1800, Greenland ~800, Australia 1000-1500), each read in a source and measured before and after on the served images"
date: 2026-12-10
tags: [research, population, hyde, timeline]
related: ["research/0026-timeline-audit-gaps/research.md", "research/0015-world-model-audit/research.md", "research/0017-australia-philippines/research.md", "tasks/0021-cited-timeline-audit-gaps/plan.md"]
---

# Siberia, Greenland and Australia, with sources read

Follows research 0026, which checked these three gaps, changed nothing, and named what it had not read. Papers were found
through OpenAlex and read in full unless marked. Figures are sums of the served people images (footsteps.willhs.me,
2026-12-10) made with `measure.py` here: "before" is the image as served (HYDE 3.5), "after" is the same image through
`footstep-generator/world_corrections.py`, the Python port of what the map draws, with this change's tables.
Raw output: `before-after.tsv` in the job's evidence.

| Gap | Verdict | Change |
| --- | --- | --- |
| Siberia ~1800 | HYDE about **three times too high**, not near-empty, at every count 1600-1900 | `siberia` row, 4 dated counts |
| Greenland ~800 | Nobody in HYDE's Greenland; Late Dorset were there, but no source gives a number | none (left out) |
| Greenland 1200-1300 (Norse, 0026's follow-up) | HYDE ~1,200 in the settlements; churchyards give a ~2,000 peak | `norse_greenland` row |
| Australia 1000-1500 | Already raised by research 0017 | none |

To follow several counts, a region row now carries dated targets (`targets: [year, people][]`, linear between, flat
outside) instead of one `targetPeople`. The three existing rows have one anchor each and draw exactly as before.

## 1. Siberia: HYDE is ~3x the counts (changed)

Research 0015 called Siberia at 1800 "nearly empty"; research 0026 found it was not, but checked no count. Here is one.

- Dmochowski 2019, *Przegląd Narodowościowy* 9 (doi:10.2478/pn-2019-0017), p. 225, read in full. Citing Dolgikh 1960,
  Kabuzan 1979 and Dmochowski 2001: Siberia and the Far East had "only 236,000 people" in the 17th century; the first
  revision (1719-22) "showed 241,000 'male souls' (i.e., around 0.5 million people)"; "the population of Siberia and the
  DW increased from 1,188.2 thousand in 1795 to 3,033.8 thousand in 1858 and up to 5,758.8 thousand in 1897".
- Sosin 2020 (doi:10.24158/fik.2020.12.20, Yakut region 1800-1830) is open access but the publisher returned a captcha
  to every request: not read, not used.

The boxes are the empire's Asian part as it stood in 1795: east of the Urals (Tobolsk governorate's west edge, ~64° E,
with the north Urals from 60° N), north of the Kazakh and Qing frontiers, Chukotka across 180°. Out: the Perm and
Orenburg lands on the Urals' east slope (Yekaterinburg, Chelyabinsk), Tuva, Amur, Primorye, Sakhalin. The counts cover
Siberia and the Far East, a little more land than the boxes, so at 1600 and 1900 the targets are if anything high.

| Year (count) | Count | HYDE before | After |
| --- | --- | --- | --- |
| 1500 | none | 1,067,464 | 1,067,464 |
| 1600 (17th c., natives) | 236,000 | 1,321,194 | 236,000 |
| 1700 (1719-22 revision) | 482,000 | 1,493,650 | 482,000 |
| 1800 (1795 revision) | 1,188,200 | 3,786,426 | 1,188,200 |
| 1900 (1897 census) | 5,758,800 | 12,080,176 | 5,758,800 |

1700's figure is the revision's 241,000 male souls doubled, as the page reads it; the census is 20 years after the image
year, so slightly high. From 1950 the map uses a different source and HYDE's figure is kept.

**The cost:** there is no count before the conquest, so before 1600 HYDE is left as it is and the region falls from
1.07 million at 1500 to 236,000 at 1600. HYDE's earlier Siberia is likely too high by a similar factor (its 1600 is 5.6x
the 17th-century native count), but no source here says by how much. Follow-up if a pre-contact estimate turns up.

Not checked: where inside Siberia HYDE puts people. The row keeps HYDE's pattern; the east-Urals strip next door (Perm,
Orenburg) holds 2.1 million at 1800 in HYDE and is not corrected here (no count read for it).

## 2. Greenland around 800: left out (no number)

HYDE has **nobody** in Greenland at 700, 800 or 900 CE, then 1,433 at 1000. Research 0026's "45 people at 800" were all
on Baffin Island and in Nunavik: its box ran to 74° W. Measured here with Greenland-only boxes (cells listed with
`measure.py --cells`: none west of Greenland's coast).

- Jensen 2006, *Meddelelser om Grønland, Man & Society* 32 (doi:10.7146/mog-ms.v32.147039), p. 11, read: West Greenland
  south of Melville Bay has Saqqaq (2500-900 cal BC), Dorset (800 cal BC - 1 cal AD) and Thule (1300 cal AD on); Late
  Dorset there "is highly questionable". So the west coast, where HYDE later puts people, was empty in 800.
- Holly & Friesen 2025, *Cambridge Archaeological Journal* 35:648 (doi:10.1017/S0959774325100061), p. 651, read: "around
  500 CE Late Dorset peoples ... reoccupied large areas including the High Arctic and northwest Greenland", and some held
  on into the 13th or 14th century. This settles 0026's open question (when Late Dorset arrived): before 800.
- Bennike 2013 (research 0026, abstract only) put "at least a thousand years" between the musk-ox and Late Dorset; it
  dates the gap, not the arrival, and does not change this.

So in 800 Late Dorset camps were in the Thule district and nobody was in the south-west. HYDE's zero is wrong but by
a few camps. No source read gives a number, and a region-total row only scales the cells HYDE has people in (it has none
in Greenland in 800), so nothing is added. Filling it would need a `lib/missingIslands.ts`-style row with an invented
headcount: left out.

## 3. Norse Greenland 1200-1300: raised to the churchyard peak (changed)

Research 0026's follow-up: "if anyone reads Lynnerup".

- Lynnerup 1998, *Meddelelser om Grønland, Man & Society* 24 (doi:10.7146/mog-ms.v24.146787), read: burial densities
  over all known churchyards give "a total population of about 26,000, i.e. an average of 1,400 individuals throughout
  500 years of settlement" (p. 4); the "peak population level, lasting perhaps for a 100-year period, may have been about
  2,000" (pp. 110-111). His model (p. 117): "a starting population of 500, reaching a peak of some 2,000 over a period
  of about 200 years, followed by a 'stable' interval of about 100 years, followed finally by a decline to 0 over 200
  years". Farm-count estimates (Gad 3,000; Berglund 4,000; Meldgaard 4,000-5,000; McGovern 5,000-6,000) he treats as
  maxima, so 2,000 is the low end for the peak.

HYDE puts 1,130-1,300 people from 1000 to 1700 in the settlements' box ([-53, 59, -42, 65.5]), growing slowly, and
~250 in Disko Bay. Row `norse_greenland`: weight 0 at 1100 (his model is ~1,000 then, near HYDE's 1,150), the 2,000 peak
at 1200 and 1300, HYDE again at 1400 (halfway down his decline, with Thule people arriving).

| Year | HYDE before (settlements' box) | After | All Greenland before → after |
| --- | --- | --- | --- |
| 1100 | 1,152 | 1,152 | 1,462 → 1,462 |
| 1200 | 1,175 | 2,000 | 1,491 → 2,316 |
| 1300 | 1,201 | 2,000 | 1,523 → 2,322 |
| 1400 | 1,224 | 1,224 | 1,553 → 1,553 |

Not changed: HYDE's 1,130 at 1000 is above his ~500 founders (the row can only move toward one figure a year), and HYDE
keeps people in the settlements after the Norse were gone (1500-1700), where Inuit then lived. Both are small.

## 4. Australia 1000-1500: no change

Research 0017's row stands (Williams 2013): measured after, 658,113 at 1000, 824,411 at 1300 and 935,000 at 1500
(HYDE 326,000-328,000). Will chose not to follow Williams' ~1.2 million peak near 1450. No new source read.

## The world total

The map's world total moves by these rows (and the existing ones): at 1800 it is 989.2 million drawn against HYDE's
991.6 million (Siberia −2.6 million); at 1900 1,724.3 against 1,730.3. Nothing else is taken or given.

## Pending

The region totals are applied in the browser, so the map changes when `main` deploys. The person cards' atlas
(`deploy/budgie/api/anthropology.json.gz`) was rebuilt here from the served images (`build.py people`) and is copied into
the API image (`deploy/budgie/api/Dockerfile`), so it ships with the next API image from `main`. No grid images change,
so nothing needs regenerating or publishing on budgie.
