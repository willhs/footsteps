---
id: task-0042-findings
type: note
purpose: "Where the modelled population before 10,000 BCE falls outside the published estimates the repo cites, for Will to decide"
tags: [population, prehistory, uncertainty]
related: ["./task.md", "../../ops/prehistory-population.md"]
created: 2026-12-27
updated: 2026-12-27
---

# The modelled population against published estimates

No number was changed. These are the places where the model and a source the repo already cites disagree.

## For Will to decide

1. **Europe's ice age dip is about twice as deep as we meant.** Research 0016 aimed for 130,000-140,000 people at 23 ka, Tallavaara
   et al. 2015's figure. The model gives **68,000**, and the map draws 57,000 after emptying the north. The likely cause: 0016 took
   206,000 as a level that already had west Europe halved, and cut from there. The model gives 204,000 with no cut at all. With only the
   earlier halving it gives 118,000, close to the target. *Suggested: retune the two European `density_multiplier` rows, then rebuild.*
2. **Sahul (Australia with New Guinea) is far above the low estimates.** At 21 ka we have 445,000 against Gautney & Holliday's 47,000
   at most. In Australia at 30 ka we have 190,000 against Williams's 5,000-17,000. The only higher figure is Bradshaw et al.'s 6.5 million,
   which is what the land could hold, not an estimate. Research 0016 left the size alone for want of evidence.
3. **Europe is also low at 30 and 13 ka:** 180,000 against 330,000 or more, and 336,000 against 410,000 or more (248,000 on the map
   at 13 ka). One world total sets every region, so raising Europe lowers the rest.
4. **Two kinds of evidence give Europe very different sizes.** At about 37 ka we have 118,000 people. A count from sites (Schmidt &
   Zimmermann 2019) gives 900-3,800. Climate-based studies give 100,000s. We follow the climate-based ones.
5. **The world total is 3 to 11 times below Timmermann & Friedrich 2016** at every date compared. This is known (research 0002), and their
   total is a model's too. At 21 ka the top of the counter's range (11.7 million) almost reaches theirs (11.8); at 60, 40 and 14 ka it does not.

At 21 ka the world total sits inside Gautney & Holliday's higher range and above their lower one, which is what a central figure
between the two should do. The counter's range there, 1.7-11.7 million, is wider than their 2.1-8.3 at both ends, on purpose (research 0009 P8).
At 11,000 BCE our 4.6 million is above McEvedy & Jones's 4 million, because the curve ends at HYDE's 4.6 million; the counter's range
starts at 4.2 million, so it leaves their figure out.

## Every comparison

People in thousands. "Model" is this script's image, "On the map" is the same year after the app's corrections. The regions have no
counter range.

| Place | ka BP | Image | Published (thousands) | Model | Verdict | Counter's range | On the map | Who | Cited in |
|---|---|---|---|---|---|---|---|---|---|
| World | 60 | 58,000 BCE | 8,208-9,376 | 818 | below, x0.1 | 435-1,535 | 818 | Timmermann & Friedrich 2016, two runs of a model | research 0002; our sum of their grid |
| World | 40 | 38,000 BCE | 12,081-12,248 | 1,804 | below, x0.15 | 798-4,230 | 1,804 | Timmermann & Friedrich 2016, two runs of a model | research 0002; our sum of their grid |
| World | 21 | 19,000 BCE | 11,796-12,027 | 4,003 | below, x0.34 | 1,675-11,682 | 3,996 | Timmermann & Friedrich 2016, two runs of a model | research 0002; our sum of their grid |
| World | 14 | 12,000 BCE | 14,578-14,788 | 4,526 | below, x0.31 | 3,766-6,499 | 4,525 | Timmermann & Friedrich 2016, two runs of a model | research 0002; our sum of their grid |
| World | 11.95 | 11,000 BCE | 4,000 | 4,576 | above, x1.1 | 4,250-5,415 | 4,574 | McEvedy & Jones 1978; Kremer 1993 | research 0005; via the US Census and Jones 2001 |
| World | 11.95 | 11,000 BCE | 1,000-10,000 | 4,576 | inside | 4,250-5,415 | 4,574 | Thomlinson 1975 | research 0005; via the US Census |
| Australia | 30 | 28,000 BCE | 5.0-17 | 190 | above, x11 |  | 190 | Williams 2013, from radiocarbon dates | research 0016; read |
| Australia | 16 | 14,000 BCE | 8.0-41 | 160 | above, x3.9 |  | 160 | Williams 2013, from radiocarbon dates | research 0016; read |
| Europe | 37 | 35,000 BCE | 0.9-3.8 | 118 | above, x31 |  | 120 | Schmidt & Zimmermann 2019, from sites, 42-33 ka | research 0034; through a summariser |
| Europe | 30 | 28,000 BCE | 330-500 | 180 | below, x0.55 |  | 182 | Tallavaara et al. 2015, main run to sensitivity run | research 0016; read |
| Europe | 23 | 21,000 BCE | 130-200 | 68 | below, x0.52 |  | 57 | Tallavaara et al. 2015, main run to sensitivity run | research 0016; read |
| Europe | 21 | 19,000 BCE | 118 | 89 | below, x0.76 |  | 76 | Ordonez & Riede 2022 | research 0034; through a summariser |
| Europe | 13 | 11,000 BCE | 410-700 | 336 | below, x0.82 |  | 248 | Tallavaara et al. 2015, main run to sensitivity run | research 0016; read |
| Old World | 21 | 19,000 BCE | 3,000-8,300 | 3,979 | inside |  | 3,972 | Gautney & Holliday 2015, forager densities | research 0002; secondhand |
| Old World | 21 | 19,000 BCE | 2,100-3,000 | 3,979 | above, x1.3 |  | 3,972 | Gautney & Holliday 2015, carnivore densities | research 0002; secondhand |
| Sahul | 30 | 28,000 BCE | 0.0-6,500 | 324 | inside |  | 324 | Bradshaw et al. 2021, a ceiling, not an estimate | research 0016; abstract |
| Sahul | 21 | 19,000 BCE | 0.0-47 | 445 | above, x9.5 |  | 445 | Gautney & Holliday 2015, an upper figure | research 0002; secondhand |

- An age is compared with the nearest 1,000-year image. The figures for 10,000 BCE are compared with 11,000 BCE, our last modelled year.
- "Old World" is everything outside the two American boxes of `holocene_shares.py`; "Europe" and "Australia" are its boxes too.
  The studies' own borders differ a little.
- "Secondhand" and "through a summariser" are the repo's own notes on how closely a paper was read. Nothing was re-read here.

Not in the table:

- **Sjodin et al. 2012**, 100,000-300,000 at 130 ka: before our first image. We have 200,000 at 100,000 BCE.
- **Our own readings of the literature**, 0.3-1 million at 70 ka and 1-3 million at 40 ka (research 0002): the curve is built from them, so
  agreement would prove nothing.
- **Cologne's glacial maximum count**, about 3,200 people: decoded from a garbled table in research 0034, for a smaller area.
- **Biraben's 1.5 million** at 50-40 ka and **Deevey's 5.3 million** at 10 ka: research 0002 marks both unverified.

## How much is guesswork

- **World curve:** 15 of its 18 figures are our choices. The three with a source are HYDE's 4.6 million and Gautney & Holliday's two ends at
  21 ka, and those two were read secondhand.
- **Habitat rules:** every size is a guess (coast x1.5, river and lake x1.3, mixed habitat x1.2, and the cold and drought limits).
- **Ramps and regional multipliers:** all guesses, some aimed at a paper.
- **Arrival dates:** all 29 regions cite papers. 13 of them also record something the papers do not settle.

## Reproduce

```bash
poetry run python footstep-generator/prehistory_population.py --verify    # into data/tiles/prehistory
poetry run python footstep-generator/compare_published_totals.py          # the table above
```
